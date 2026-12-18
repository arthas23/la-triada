import { ObjectId } from 'mongodb';
import { col, siguiente } from './db.js';
import { config } from './config.js';

export class ConflictoError extends Error {
  constructor(ids) {
    super('Prendas no disponibles');
    this.ids = ids;
  }
}

const TRANSICIONES = {
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['pagado', 'cancelado'],
  pagado: ['entregado'],
  entregado: [],
  cancelado: [],
};

export const soloDigitos = (s) => String(s || '').replace(/\D/g, '');

export function normalizarTelefono(tel) {
  const d = soloDigitos(tel);
  return d.length === 8 ? `591${d}` : d;
}

// Un pedido repetido (misma Idempotency-Key) solo se devuelve a quien lo hizo: mismo teléfono.
async function repetidoDe(previo, telefono) {
  const cliente = await col('customers').findOne({ _id: previo.cliente_id }, { projection: { telefono: 1 } });
  if (cliente?.telefono !== normalizarTelefono(telefono)) throw new ConflictoError([]);
  return { pedido: previo, repetido: true };
}

export function telefonoValido(tel) {
  const d = soloDigitos(tel);
  // Bolivia: 8 dígitos (móvil empieza en 6 o 7), con o sin 591 delante
  return /^(591)?[67]\d{7}$/.test(d) || (d.length >= 8 && d.length <= 15);
}

/** Texto del mensaje de WhatsApp: código, prendas con talla y total. Sin datos personales. */
export function textoWhatsApp(pedido, nombre) {
  const prendas = pedido.items
    .map((i) => `• ${i.titulo}${i.talla ? ` (${i.talla})` : ''} — Bs ${i.precio}`)
    .join('\n');
  const primerNombre = String(nombre || '').trim().split(/\s+/)[0];
  return (
    `¡Hola LA TRIADA! Soy ${primerNombre}.\n` +
    `Quiero mi pedido ${pedido.codigo_orden}:\n${prendas}\n` +
    `Total: Bs ${pedido.total}`
  );
}

export function enlaceWhatsApp(numero, texto) {
  return `https://wa.me/${soloDigitos(numero)}?text=${encodeURIComponent(texto)}`;
}

/**
 * Crea el pedido y reserva sus prendas.
 * La base local no es replica set, así que no hay transacción multi-documento:
 * cada prenda se reserva con una actualización condicional atómica y, si una falla,
 * se liberan las ya reservadas antes de responder 409. No queda pedido parcial.
 */
export async function crearPedido({ nombre, telefono, ids, utm, idempotencyKey }) {
  if (idempotencyKey) {
    const previo = await col('orders').findOne({ idempotency_key: idempotencyKey });
    if (previo) return repetidoDe(previo, telefono);
  }
  const ahora = new Date();
  const hasta = new Date(ahora.getTime() + config.reservaMinutos * 60000);
  const ordenId = new ObjectId();
  const unicos = [...new Set(ids.map(String))];
  const reservadas = [];
  const fallidas = [];

  for (const id of unicos) {
    if (!ObjectId.isValid(id)) { fallidas.push(id); continue; }
    const prenda = await col('products').findOneAndUpdate(
      {
        _id: new ObjectId(id),
        estado_publicacion: 'publicada',
        $or: [
          { estado_stock: 'disponible' },
          { estado_stock: 'reservada', reservado_hasta: { $lt: ahora } },
        ],
      },
      { $set: { estado_stock: 'reservada', reservado_hasta: hasta, reservado_orden: ordenId, updatedAt: ahora } },
      { returnDocument: 'after' },
    );
    if (prenda) reservadas.push(prenda);
    else fallidas.push(id);
  }

  if (fallidas.length) {
    await liberar(ordenId);
    throw new ConflictoError(fallidas);
  }

  const tel = normalizarTelefono(telefono);
  const cliente = await col('customers').findOneAndUpdate(
    { telefono: tel },
    {
      $setOnInsert: { telefono: tel, createdAt: ahora, origen_utm: utm || null },
      $set: { nombre: String(nombre).trim(), consentimiento: true, consentimiento_fecha: ahora, updatedAt: ahora },
    },
    { upsert: true, returnDocument: 'after' },
  );

  const n = await siguiente('pedido');
  const pedido = {
    _id: ordenId,
    codigo_orden: `TRI-${ahora.getFullYear()}-${String(n).padStart(4, '0')}`,
    cliente_id: cliente._id,
    items: reservadas.map((p) => ({
      producto_id: p._id,
      sku: p.sku,
      slug: p.slug,
      titulo: p.titulo,
      talla: p.talla_etiqueta,
      precio: p.precio, // del servidor, nunca del navegador
      costo: p.costo ?? null,
      imagen: p.imagenes?.colgada_sm || p.imagenes?.ficha,
    })),
    total: reservadas.reduce((s, p) => s + (p.precio || 0), 0),
    estado_flujo: 'pendiente',
    historial_estados: [{ estado: 'pendiente', fecha: ahora, actor: 'comprador' }],
    reserva_expira: hasta,
    origen_utm: utm || null,
    idempotency_key: idempotencyKey || null,
    createdAt: ahora,
    updatedAt: ahora,
  };

  const sitio = await col('site_content').findOne({ _id: 'sitio' });
  pedido.mensaje_whatsapp = textoWhatsApp(pedido, nombre);
  pedido.whatsapp_url = enlaceWhatsApp(sitio?.whatsapp || '', pedido.mensaje_whatsapp);

  try {
    await col('orders').insertOne(pedido);
  } catch (e) {
    await liberar(ordenId);
    if (e.code === 11000 && idempotencyKey) {
      const previo = await col('orders').findOne({ idempotency_key: idempotencyKey });
      if (previo) return repetidoDe(previo, telefono);
    }
    throw e;
  }
  return { pedido, repetido: false };
}

async function liberar(ordenId) {
  await col('products').updateMany(
    { reservado_orden: ordenId, estado_stock: 'reservada' },
    { $set: { estado_stock: 'disponible', reservado_hasta: null, reservado_orden: null, updatedAt: new Date() } },
  );
}

export async function cambiarEstado(codigo, nuevo, actor) {
  const pedido = await col('orders').findOne({ codigo_orden: codigo });
  if (!pedido) return { error: 404 };
  if (!TRANSICIONES[pedido.estado_flujo]?.includes(nuevo)) {
    return { error: 409, mensaje: `No se puede pasar de ${pedido.estado_flujo} a ${nuevo}.` };
  }
  const ahora = new Date();
  const set = { estado_flujo: nuevo, updatedAt: ahora };
  const ids = pedido.items.map((i) => i.producto_id);
  if (nuevo === 'confirmado') {
    set.reserva_expira = null;
    await col('products').updateMany(
      { _id: { $in: ids }, reservado_orden: pedido._id },
      { $set: { reservado_hasta: null, updatedAt: ahora } },
    );
  }
  if (nuevo === 'pagado') {
    await col('products').updateMany(
      { _id: { $in: ids } },
      { $set: { estado_stock: 'vendida', fecha_venta: ahora, reservado_hasta: null, updatedAt: ahora } },
    );
  }
  if (nuevo === 'cancelado') await liberar(pedido._id);
  await col('orders').updateOne(
    { _id: pedido._id },
    { $set: set, $push: { historial_estados: { estado: nuevo, fecha: ahora, actor } } },
  );
  return { ok: true };
}

export async function extenderReserva(codigo, minutos) {
  const pedido = await col('orders').findOne({ codigo_orden: codigo, estado_flujo: 'pendiente' });
  if (!pedido) return { error: 409, mensaje: 'Solo se extienden pedidos pendientes.' };
  const base = Math.max(Date.now(), new Date(pedido.reserva_expira || 0).getTime());
  const hasta = new Date(base + minutos * 60000);
  await col('orders').updateOne({ _id: pedido._id }, { $set: { reserva_expira: hasta, updatedAt: new Date() } });
  await col('products').updateMany(
    { reservado_orden: pedido._id, estado_stock: 'reservada' },
    { $set: { reservado_hasta: hasta } },
  );
  return { ok: true, reserva_expira: hasta };
}

/** Job de cada minuto: libera reservas vencidas y publica prendas programadas. */
export async function tareasPeriodicas() {
  const ahora = new Date();
  const vencidos = await col('orders')
    .find({ estado_flujo: 'pendiente', reserva_expira: { $lt: ahora } })
    .toArray();
  for (const p of vencidos) {
    await liberar(p._id);
    await col('orders').updateOne(
      { _id: p._id },
      {
        $set: { estado_flujo: 'cancelado', updatedAt: ahora },
        $push: { historial_estados: { estado: 'cancelado', fecha: ahora, actor: 'sistema: reserva vencida' } },
      },
    );
  }
  // prendas reservadas sin pedido vivo (p. ej. caída a mitad de un pedido)
  await col('products').updateMany(
    { estado_stock: 'reservada', reservado_hasta: { $lt: ahora } },
    { $set: { estado_stock: 'disponible', reservado_hasta: null, reservado_orden: null } },
  );
  const pub = await col('products').updateMany(
    { estado_publicacion: 'programada', publicar_en: { $lte: ahora } },
    { $set: { estado_publicacion: 'publicada', fecha_publicacion: ahora, updatedAt: ahora } },
  );
  return { cancelados: vencidos.length, publicadas: pub.modifiedCount };
}
