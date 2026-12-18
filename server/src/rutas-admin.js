import { Router } from 'express';
import { ObjectId } from 'mongodb';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { col, siguiente, fotos } from './db.js';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { config } from './config.js';
import { requiereSesion } from './auth.js';
import { cambiarEstado, extenderReserva } from './pedidos.js';
import { slugify } from './util.js';

const r = Router();
const admin = requiereSesion('admin');
const inventario = requiereSesion('admin', 'curador');
const ejecutar = promisify(execFile);

// ---------- Dashboard ----------
function lunes(d) {
  const x = new Date(d);
  const dia = (x.getDay() + 6) % 7;
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - dia);
  return x;
}

r.get('/resumen', admin, async (req, res) => {
  const semanas = Math.min(Math.max(Number(req.query.semanas) || 8, 1), 52);
  const desde = lunes(new Date(Date.now() - (semanas - 1) * 7 * 864e5));
  const pagados = await col('orders')
    .find({ estado_flujo: { $in: ['pagado', 'entregado'] } })
    .project({ total: 1, items: 1, historial_estados: 1, createdAt: 1 })
    .toArray();
  const fechaPago = (o) => o.historial_estados?.find((h) => h.estado === 'pagado')?.fecha || o.createdAt;

  const serie = [];
  for (let i = 0; i < semanas; i++) {
    const ini = new Date(desde.getTime() + i * 7 * 864e5);
    serie.push({ semana: ini.toISOString().slice(0, 10), ventas: 0, prendas: 0 });
  }
  for (const o of pagados) {
    const f = new Date(fechaPago(o));
    const i = Math.floor((lunes(f) - desde) / (7 * 864e5));
    if (i >= 0 && i < semanas) { serie[i].ventas += o.total; serie[i].prendas += o.items.length; }
  }
  const total = serie.reduce((s, x) => s + x.ventas, 0);
  const mejor = serie.reduce((m, x) => (x.ventas > m.ventas ? x : m), serie[0]);

  const [stock, pendientes, estilos] = await Promise.all([
    col('products').aggregate([{ $group: { _id: '$estado_stock', n: { $sum: 1 }, valor: { $sum: '$precio' } } }]).toArray(),
    col('orders').find({ estado_flujo: { $in: ['pendiente', 'confirmado'] } }).sort({ createdAt: -1 }).limit(6).toArray(),
    col('products').aggregate([
      { $match: { estado_stock: { $ne: 'vendida' }, estado_publicacion: 'publicada' } },
      { $group: { _id: '$estilo', n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  res.json({
    kpi: {
      ventas_totales: total,
      promedio_periodo: { valor: Math.round(total / semanas), periodos: semanas },
      mejor_periodo: { semana: mejor.semana, ventas: mejor.ventas, participacion: total ? Math.round((mejor.ventas / total) * 100) : 0 },
    },
    serie,
    stock: Object.fromEntries(stock.map((s) => [s._id, { n: s.n, valor: s.valor }])),
    por_estilo: estilos,
    pendientes: pendientes.map(({ idempotency_key, ...o }) => o),
  });
});

// ---------- Inventario ----------
r.get('/productos', inventario, async (req, res) => {
  const filtro = {};
  if (req.query.q) filtro.$text = { $search: String(req.query.q).slice(0, 80) };
  if (req.query.estado) filtro.estado_stock = String(req.query.estado);
  if (req.query.publicacion) filtro.estado_publicacion = String(req.query.publicacion);
  const proj = req.usuario.rol === 'admin' ? {} : { costo: 0 };
  const productos = await col('products').find(filtro, { projection: proj }).sort({ orden: 1 }).toArray();
  res.json({ productos });
});

const EDITABLES = ['titulo', 'descripcion', 'marca', 'precio', 'costo', 'talla_etiqueta', 'condicion', 'medidas_cm',
  'estilo', 'tipo', 'estado_publicacion', 'publicar_en', 'destacado', 'orden', 'estado_stock'];

function validar(body, rol) {
  const set = {};
  for (const k of EDITABLES) if (k in body) set[k] = body[k];
  if (rol !== 'admin') delete set.costo;
  if ('precio' in set) set.precio = Math.max(0, Math.round(Number(set.precio) || 0));
  if ('costo' in set) set.costo = set.costo === '' || set.costo == null ? null : Math.max(0, Number(set.costo));
  if ('condicion' in set) set.condicion = Math.min(10, Math.max(1, Math.round(Number(set.condicion) || 9)));
  if ('talla_etiqueta' in set) set.talla_etiqueta = String(set.talla_etiqueta || '').trim() || null;
  if ('estado_publicacion' in set && !['borrador', 'programada', 'publicada', 'archivada'].includes(set.estado_publicacion)) {
    delete set.estado_publicacion;
  }
  if ('estado_stock' in set && !['disponible', 'vendida'].includes(set.estado_stock)) delete set.estado_stock;
  if ('publicar_en' in set) set.publicar_en = set.publicar_en ? new Date(set.publicar_en) : null;
  if (set.destacado && typeof set.destacado === 'object') {
    set.destacado = {
      desde: new Date(set.destacado.desde || Date.now()),
      hasta: new Date(set.destacado.hasta || Date.now() + 14 * 864e5),
      orden: Number(set.destacado.orden) || 1,
    };
  }
  if ('titulo' in set) set.titulo = String(set.titulo || '').trim().slice(0, 120);
  for (const k of ['descripcion', 'marca', 'estilo', 'tipo']) {
    if (k in set) set[k] = String(set[k] ?? '').trim().slice(0, k === 'descripcion' ? 1000 : 60);
  }
  if ('orden' in set) set.orden = Number(set.orden) || 0;
  if ('medidas_cm' in set) {
    // solo medidas con nombre de letras (sin $ ni puntos) y valor numérico
    const m = set.medidas_cm && typeof set.medidas_cm === 'object' ? set.medidas_cm : {};
    set.medidas_cm = Object.fromEntries(Object.entries(m)
      .filter(([k, v]) => /^\p{L}[\p{L} _-]{0,29}$/u.test(k) && v !== '' && Number.isFinite(Number(v)))
      .slice(0, 12)
      .map(([k, v]) => [k, Number(v)]));
  }
  if ('destacado' in set && (!set.destacado || typeof set.destacado !== 'object')) set.destacado = null;
  for (const k of ['publicar_en']) if (set[k] && Number.isNaN(set[k].getTime())) set[k] = null;
  if (set.destacado && [set.destacado.desde, set.destacado.hasta].some((d) => Number.isNaN(d.getTime()))) set.destacado = null;
  return set;
}

// Borra una prenda nueva que nunca se completó (borrador sin foto, sin pedidos).
r.delete('/productos/:id', inventario, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).end();
  const _id = new ObjectId(req.params.id);
  const enPedido = await col('orders').countDocuments({ 'items.producto_id': _id });
  const out = enPedido ? { deletedCount: 0 } : await col('products').deleteOne({
    _id, estado_publicacion: 'borrador', 'imagenes.colgada': { $exists: false },
  });
  if (!out.deletedCount) return res.status(409).json({ error: { codigo: 'NO_BORRABLE', mensaje: 'Solo se borra una prenda nueva sin foto ni pedidos.' } });
  res.status(204).end();
});

r.patch('/productos/:id', inventario, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).end();
  const set = validar(req.body || {}, req.usuario.rol);
  const actual = await col('products').findOne({ _id: new ObjectId(req.params.id) });
  if (!actual) return res.status(404).end();
  if (set.estado_publicacion === 'publicada' && actual.estado_publicacion !== 'publicada') set.fecha_publicacion = new Date();
  if (set.estado_stock === 'vendida' && actual.estado_stock !== 'vendida') set.fecha_venta = new Date();
  if (set.estado_stock === 'disponible') Object.assign(set, { fecha_venta: null, reservado_hasta: null, reservado_orden: null });
  set.updatedAt = new Date();
  await col('products').updateOne({ _id: actual._id }, { $set: set });
  res.json({ producto: await col('products').findOne({ _id: actual._id }) });
});

r.post('/productos', inventario, async (req, res) => {
  const set = validar(req.body || {}, req.usuario.rol);
  if (!set.titulo) return res.status(400).json({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Falta el título.' } });
  const n = await siguiente('sku');
  const ahora = new Date();
  const doc = {
    sku: `TRI-${String(n).padStart(4, '0')}`,
    slug: `${slugify(set.titulo)}-${n}`,
    descripcion: '', marca: 'Ropa americana', precio: 0, costo: null, talla_etiqueta: null, condicion: 9,
    medidas_cm: {}, estilo: 'calle', tipo: 'blusa', orden: 1000 + n,
    imagenes: {}, color_fondo: '#EFE6DA', estado_stock: 'disponible', estado_publicacion: 'borrador',
    publicar_en: null, fecha_publicacion: null, fecha_venta: null, reservado_hasta: null, reservado_orden: null,
    destacado: null, createdAt: ahora, updatedAt: ahora,
    ...set,
  };
  await col('products').insertOne(doc);
  res.status(201).json({ producto: doc });
});

// Foto nueva (data URL). Si la foto tiene fondo liso, se recorta para el perchero.
r.post('/productos/:id/foto', inventario, async (req, res) => {
  const p = ObjectId.isValid(req.params.id) && await col('products').findOne({ _id: new ObjectId(req.params.id) });
  if (!p) return res.status(404).end();
  const m = String(req.body?.dataUrl || '').match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  if (!m) return res.status(400).json({ error: { codigo: 'FORMATO', mensaje: 'Sube una foto JPG, PNG o WebP.' } });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 12 * 1024 * 1024) return res.status(413).json({ error: { codigo: 'PESADA', mensaje: 'La foto pesa más de 12 MB.' } });

  const tmpDir = path.join(config.dirFotos, '_subidas');
  await fs.mkdir(tmpDir, { recursive: true });
  const base = `${p.slug}-${Date.now().toString(36)}`;
  const original = path.join(tmpDir, `${base}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`);
  await fs.writeFile(original, buf);
  try {
    await ejecutar(config.python, [config.recortador, tmpDir, config.dirFotos, path.basename(original)], { timeout: 120000 });
    const slugArchivo = slugify(base);
    for (const nombre of [`${slugArchivo}.webp`, `${slugArchivo}-sm.webp`, `${slugArchivo}-ficha.webp`]) {
      const ruta = path.join(config.dirFotos, nombre);
      if (!(await fs.stat(ruta).catch(() => null))) continue;
      await pipeline(createReadStream(ruta), fotos().openUploadStream(nombre, { contentType: 'image/webp' }));
    }
    const imagenes = {
      colgada: `/prendas/${slugArchivo}.webp`,
      colgada_sm: `/prendas/${slugArchivo}-sm.webp`,
      ficha: `/prendas/${slugArchivo}-ficha.webp`,
      fotos: [],
    };
    await col('products').updateOne({ _id: p._id }, { $set: { imagenes, updatedAt: new Date() } });
    res.json({ imagenes });
  } catch (e) {
    res.status(500).json({ error: { codigo: 'RECORTE', mensaje: 'No se pudo procesar la foto. ¿Está instalado Python con Pillow, numpy y scipy?' } });
  } finally {
    fs.unlink(original).catch(() => {});
  }
});

// ---------- Pedidos ----------
r.get('/pedidos', admin, async (req, res) => {
  const filtro = req.query.estado ? { estado_flujo: String(req.query.estado) } : {};
  const pedidos = await col('orders').aggregate([
    { $match: filtro },
    { $sort: { createdAt: -1 } },
    { $limit: 200 },
    { $lookup: { from: 'customers', localField: 'cliente_id', foreignField: '_id', as: 'cliente' } },
    { $set: { cliente: { $first: '$cliente' } } },
    { $project: { idempotency_key: 0, 'cliente.consentimiento': 0 } },
  ]).toArray();
  res.json({ pedidos });
});

r.patch('/pedidos/:codigo', admin, async (req, res) => {
  const out = await cambiarEstado(req.params.codigo, req.body?.estado, req.usuario.uid);
  if (out.error) return res.status(out.error).json({ error: { codigo: 'TRANSICION', mensaje: out.mensaje || 'Pedido no encontrado.' } });
  res.json(out);
});

r.post('/pedidos/:codigo/extender', admin, async (req, res) => {
  const minutos = Math.min(Math.max(Number(req.body?.minutos) || 30, 5), 24 * 60);
  const out = await extenderReserva(req.params.codigo, minutos);
  if (out.error) return res.status(out.error).json({ error: { codigo: 'EXTENDER', mensaje: out.mensaje } });
  res.json(out);
});

// ---------- Página y redes ----------
r.get('/sitio', admin, async (_req, res) => {
  res.json({
    sitio: await col('site_content').findOne({ _id: 'sitio' }),
    estilos: await col('styles').find().sort({ orden: 1 }).toArray(),
  });
});

r.put('/sitio', admin, async (req, res) => {
  const b = req.body || {};
  const set = {};
  for (const k of ['titular', 'subtitular', 'anuncio', 'direccion', 'horario']) {
    if (k in b) set[k] = String(b[k] || '').slice(0, 240);
  }
  if ('whatsapp' in b) set.whatsapp = String(b.whatsapp || '').replace(/\D/g, '').slice(0, 15);
  if (Array.isArray(b.redes)) {
    set.redes = b.redes.slice(0, 8).map((x, i) => ({
      red: String(x.red || '').slice(0, 20),
      usuario: String(x.usuario || '').slice(0, 60),
      url: /^https:\/\//.test(x.url || '') ? String(x.url).slice(0, 200) : '',
      visible: x.visible !== false,
      orden: i,
    }));
  }
  set.updatedAt = new Date();
  await col('site_content').updateOne({ _id: 'sitio' }, { $set: set }, { upsert: true });
  res.json({ sitio: await col('site_content').findOne({ _id: 'sitio' }) });
});

r.patch('/estilos/:slug', admin, async (req, res) => {
  const set = { updatedAt: new Date() };
  for (const k of ['nombre', 'bajada', 'descripcion']) if (k in (req.body || {})) set[k] = String(req.body[k]).slice(0, 240);
  if ('activo' in (req.body || {})) set.activo = Boolean(req.body.activo);
  await col('styles').updateOne({ slug: req.params.slug }, { $set: set });
  res.json({ estilo: await col('styles').findOne({ slug: req.params.slug }) });
});

export default r;
