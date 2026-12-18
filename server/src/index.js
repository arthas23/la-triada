import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { conectar } from './db.js';
import { login, logout, requiereSesion, yo } from './auth.js';
import publicas from './rutas-publicas.js';
import adminRutas from './rutas-admin.js';
import { tareasPeriodicas } from './pedidos.js';

await conectar();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// límite simple de peticiones para login y pedidos
const visitas = new Map();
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
app.use('/api', publicas);
app.use('/api/admin', adminRutas);
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', (_req, res) => res.status(404).json({ error: { codigo: 'NO_EXISTE', mensaje: 'Ruta no encontrada.' } }));

app.use('/prendas', express.static(config.dirFotos, { maxAge: '7d', immutable: true }));

if (fs.existsSync(config.dirWeb)) {
  app.use(express.static(config.dirWeb, { maxAge: '1h', index: false }));
  app.get('/{*ruta}', (_req, res) => res.sendFile(path.join(config.dirWeb, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: { codigo: 'INTERNO', mensaje: 'Algo salió mal. Intenta de nuevo.' } });
});

setInterval(() => tareasPeriodicas().catch((e) => console.error('job', e)), 60000);
tareasPeriodicas().catch(() => {});

app.listen(config.puerto, () => {
  console.log(`LA TRIADA lista en http://localhost:${config.puerto}`);
});
