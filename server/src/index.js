import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { conectar, fotos, col } from './db.js';
import { login, logout, requiereSesion, yo } from './auth.js';
import publicas from './rutas-publicas.js';
import adminRutas from './rutas-admin.js';
import { tareasPeriodicas } from './pedidos.js';
import seo, { paginaHtml } from './seo.js';

await conectar();

const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', config.trustProxy);

// Cabeceras de seguridad. La tienda solo carga recursos propios y las fuentes de Google.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (config.cookieSegura) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});

// Solo la subida de fotos del panel admite cuerpos grandes.
app.use('/api/admin/productos/:id/foto', express.json({ limit: '16mb' }));
app.use(express.json({ limit: '100kb' }));

// límite simple de peticiones para login y pedidos
const visitas = new Map();
setInterval(() => {
  const corte = Date.now() - 10 * 60000;
  for (const [k, v] of visitas) if (!v.length || v[v.length - 1] < corte) visitas.delete(k);
}, 5 * 60000).unref();
function limite(max, ventanaMs) {
  return (req, res, next) => {
    const clave = `${req.path}|${req.ip}`;
    const ahora = Date.now();
    const v = (visitas.get(clave) || []).filter((t) => ahora - t < ventanaMs);
    v.push(ahora);
    visitas.set(clave, v);
    if (v.length > max) return res.status(429).json({ error: { codigo: 'LIMITE', mensaje: 'Espera un momento e intenta de nuevo.' } });
    next();
  };
}

app.post('/api/auth/login', limite(20, 60000), login);
app.post('/api/auth/logout', logout);
app.get('/api/auth/yo', requiereSesion(), yo);
app.post('/api/pedidos', limite(10, 60000));
app.post('/api/eventos', limite(60, 60000));
app.post('/api/productos/disponibilidad', limite(60, 60000));
app.use('/api', publicas);
app.use('/api/admin', adminRutas);
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', (_req, res) => res.status(404).json({ error: { codigo: 'NO_EXISTE', mensaje: 'Ruta no encontrada.' } }));

app.use('/prendas', express.static(config.dirFotos, { maxAge: '7d', immutable: true }));
// Si la foto no está en el disco (servidor nuevo), se busca en la base.
app.get('/prendas/:archivo', async (req, res, next) => {
  const nombre = req.params.archivo;
  if (!/^[a-z0-9-]+\.webp$/.test(nombre)) return next();
  const f = await col('fotos.files').findOne({ filename: nombre }, { sort: { uploadDate: -1 } });
  if (!f) return next();
  res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=604800, immutable' });
  fotos().openDownloadStream(f._id).on('error', next).pipe(res);
});

if (fs.existsSync(config.dirWeb)) {
  app.use(express.static(config.dirWeb, { maxAge: '1h', index: false }));
  app.use(seo);
  app.get('/{*ruta}', async (req, res, next) => {
    try {
      const [estado, html] = await paginaHtml(req);
      res.status(estado).type('html').set('Cache-Control', 'no-cache').send(html);
    } catch (e) { next(e); }
  });
}

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: { codigo: 'PESADO', mensaje: 'La petición es demasiado grande.' } });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { codigo: 'JSON', mensaje: 'Datos mal formados.' } });
  console.error(err);
  res.status(500).json({ error: { codigo: 'INTERNO', mensaje: 'Algo salió mal. Intenta de nuevo.' } });
});

setInterval(() => tareasPeriodicas().catch((e) => console.error('job', e)), 60000);
tareasPeriodicas().catch(() => {});

app.listen(config.puerto, () => {
  console.log(`LA TRIADA lista en http://localhost:${config.puerto}`);
});
