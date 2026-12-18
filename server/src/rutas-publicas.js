import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { col } from './db.js';
import { crearPedido, ConflictoError, telefonoValido } from './pedidos.js';

const r = Router();

// Campos que ve el público: nunca costo, ni datos de reserva.
const PUBLICO = {
  sku: 1, slug: 1, titulo: 1, descripcion: 1, marca: 1, precio: 1, talla_etiqueta: 1,
  condicion: 1, medidas_cm: 1, estilo: 1, tipo: 1, imagenes: 1, color_fondo: 1,
  estado_stock: 1, fecha_publicacion: 1, fecha_venta: 1, destacado: 1, orden: 1,
};

const lista = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);

function vigenteAhora(p) {
  // una reserva vencida cuenta como disponible aunque el job no haya corrido
  if (p.estado_stock === 'reservada' && p.reservado_hasta && p.reservado_hasta < new Date()) {
    return { ...p, estado_stock: 'disponible' };
  }
  return p;
}

function limpiar(p) {
  const { reservado_hasta, reservado_orden, costo, ...resto } = vigenteAhora(p);
  return resto;
}

r.get('/sitio', async (_req, res) => {
  const [sitio, estilos, tipos, conteo, vendidas] = await Promise.all([
    col('site_content').findOne({ _id: 'sitio' }),
    col('styles').find({ activo: true }).sort({ orden: 1 }).toArray(),
    col('garment_types').find().sort({ orden: 1 }).toArray(),
    col('products')
      .aggregate([
        { $match: { estado_publicacion: 'publicada', estado_stock: { $ne: 'vendida' } } },
        { $group: { _id: '$estilo', n: { $sum: 1 } } },
      ])
      .toArray(),
    col('products').countDocuments({ estado_stock: 'vendida', estado_publicacion: { $ne: 'borrador' } }),
  ]);
  const porEstilo = Object.fromEntries(conteo.map((c) => [c._id, c.n]));
  const { whatsapp, ...publico } = sitio || {};
  res.json({
    sitio: { ...publico, tiene_whatsapp: Boolean(whatsapp) },
    estilos: estilos.map((e) => ({ ...e, prendas: porEstilo[e.slug] || 0 })),
    tipos,
    vendidas,
  });
});

r.get('/productos', async (req, res) => {
  const q = req.query;
  const filtro = { estado_publicacion: 'publicada', estado_stock: { $ne: 'vendida' } };
  const estilos = lista(q.estilo), tipos = lista(q.tipo), tallas = lista(q.talla);
  if (estilos.length) filtro.estilo = { $in: estilos };
  if (tipos.length) filtro.tipo = { $in: tipos };
  if (tallas.length) filtro.talla_etiqueta = { $in: tallas.map((t) => (t === 'sin-talla' ? null : t)) };
  const min = Number(q.min), max = Number(q.max);
  if (min || max) filtro.precio = { ...(min ? { $gte: min } : {}), ...(max ? { $lte: max } : {}) };
  if (q.q) filtro.$text = { $search: String(q.q).slice(0, 80) };
  if (q.destacados) {
    const ahora = new Date();
    filtro['destacado.desde'] = { $lte: ahora };
    filtro['destacado.hasta'] = { $gte: ahora };
  }
  const orden = { precio_asc: { precio: 1 }, precio_desc: { precio: -1 }, nuevo: { fecha_publicacion: -1 } }[q.orden]
    || (q.destacados ? { 'destacado.orden': 1 } : { orden: 1 });

  let productos = (await col('products').find(filtro, { projection: { ...PUBLICO, reservado_hasta: 1 } })
    .sort(orden).limit(200).toArray()).map(limpiar);
  if (q.disponible === '1') productos = productos.filter((p) => p.estado_stock === 'disponible');
  res.json({ total: productos.length, productos });
});

r.get('/productos/:slug', async (req, res) => {
  const p = await col('products').findOne(
    { slug: req.params.slug, estado_publicacion: { $in: ['publicada'] } },
    { projection: { ...PUBLICO, reservado_hasta: 1 } },
  );
  if (!p) return res.status(404).json({ error: { codigo: 'NO_ENCONTRADA', mensaje: 'Esta prenda no existe o ya no está publicada.' } });
  const relacionadas = await col('products')
    .find(
      { estilo: p.estilo, slug: { $ne: p.slug }, estado_publicacion: 'publicada', estado_stock: { $ne: 'vendida' } },
      { projection: PUBLICO },
    )
    .sort({ orden: 1 }).limit(8).toArray();
  res.json({ producto: limpiar(p), relacionadas });
});

r.get('/archivo', async (_req, res) => {
  const vendidas = await col('products')
    .find({ estado_stock: 'vendida', estado_publicacion: { $ne: 'borrador' } }, { projection: PUBLICO })
    .sort({ fecha_venta: -1 }).limit(120).toArray();
  res.json({ productos: vendidas });
});

r.post('/productos/disponibilidad', async (req, res) => {
  const pedidos = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 50).map(String) : [];
  const ids = pedidos.filter((id) => ObjectId.isValid(id));
  const docs = await col('products')
    .find({ _id: { $in: ids.map((i) => new ObjectId(i)) } }, { projection: { ...PUBLICO, reservado_hasta: 1, estado_publicacion: 1 } })
    .toArray();
  const porId = new Map(docs.map((d) => [String(d._id), vigenteAhora(d)]));
  const disponibles = [], no_disponibles = [];
  for (const id of pedidos) {
    const d = porId.get(String(id));
    if (d && d.estado_publicacion === 'publicada' && d.estado_stock === 'disponible') disponibles.push(limpiar(d));
    else no_disponibles.push({ _id: id, titulo: d?.titulo || 'Una prenda', estado: d?.estado_stock || 'retirada' });
  }
  res.json({ disponibles, no_disponibles });
});

r.post('/pedidos', async (req, res) => {
  const { nombre, telefono, consentimiento, ids, utm } = req.body || {};
  const detalles = {};
  if (typeof nombre !== 'string' || nombre.trim().length < 2) detalles.nombre = 'Escribe tu nombre.';
  if (!telefonoValido(telefono)) detalles.telefono = 'Revisa tu número de WhatsApp (8 dígitos).';
  if (consentimiento !== true) detalles.consentimiento = 'Necesitamos tu permiso para guardar estos datos.';
  if (!Array.isArray(ids) || !ids.length || ids.length > 20) detalles.ids = 'Tu bolsa está vacía.';
  if (Object.keys(detalles).length) {
    return res.status(400).json({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos.', detalles } });
  }
  const sitio = await col('site_content').findOne({ _id: 'sitio' });
  if (!sitio?.whatsapp) {
    return res.status(503).json({
      error: { codigo: 'SIN_WHATSAPP', mensaje: 'La tienda todavía no configuró su número de WhatsApp.' },
    });
  }
  const limpioUtm = utm && typeof utm === 'object'
    ? Object.fromEntries(Object.entries(utm).filter(([k]) => /^utm_/.test(k)).map(([k, v]) => [k, String(v).slice(0, 80)]))
    : null;
  try {
    const { pedido, repetido } = await crearPedido({
      nombre: nombre.trim().slice(0, 80), telefono, ids: ids.map(String), utm: limpioUtm,
      idempotencyKey: req.get('Idempotency-Key')?.slice(0, 80),
    });
    res.status(repetido ? 200 : 201).json({
      codigo: pedido.codigo_orden,
      total: pedido.total,
      items: pedido.items.map(({ costo, ...i }) => i),
      reserva_expira: pedido.reserva_expira,
      whatsapp_url: pedido.whatsapp_url,
    });
  } catch (e) {
    if (e instanceof ConflictoError) {
      return res.status(409).json({
        error: { codigo: 'NO_DISPONIBLE', mensaje: 'Alguien se adelantó con una prenda.', detalles: { ids: e.ids } },
      });
    }
    throw e;
  }
});

r.post('/eventos', async (req, res) => {
  const { tipo, datos } = req.body || {};
  if (datos && (typeof datos !== 'object' || Array.isArray(datos))) return res.status(204).end();
  const permitidos = ['view_item_list', 'select_item', 'view_item', 'add_to_cart', 'begin_checkout'];
  const texto = JSON.stringify(datos || {});
  if (permitidos.includes(tipo) && texto.length < 2000) {
    await col('events').insertOne({ tipo, datos: JSON.parse(texto), fecha: new Date() }).catch(() => {});
  }
  res.status(204).end();
});

export default r;
