import crypto from 'node:crypto';
import { config } from './config.js';
import { col } from './db.js';

const COOKIE = 'lt_sesion';
const DURACION_MS = 8 * 60 * 60 * 1000;

export function politicaClave(clave) {
  return typeof clave === 'string' && clave.length >= 12 && /[A-Z]/.test(clave) && /[a-z]/.test(clave);
}

export function hashClave(clave) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clave, sal, 64).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

function verificarClave(clave, guardado) {
  const [, sal, hash] = String(guardado).split('$');
  if (!sal || !hash) return false;
  const calc = crypto.scryptSync(clave, sal, 64);
  return crypto.timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}

function firmar(datos) {
  const cuerpo = Buffer.from(JSON.stringify(datos)).toString('base64url');
  const firma = crypto.createHmac('sha256', config.secreto).update(cuerpo).digest('base64url');
  return `${cuerpo}.${firma}`;
}

function leerToken(token) {
  const [cuerpo, firma] = String(token || '').split('.');
  if (!cuerpo || !firma) return null;
  const esperada = crypto.createHmac('sha256', config.secreto).update(cuerpo).digest('base64url');
  const a = Buffer.from(firma), b = Buffer.from(esperada);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString());
  return datos.exp > Date.now() ? datos : null;
}

function cookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]),
  );
}

export async function login(req, res) {
  const { email, clave } = req.body || {};
  const usuario = await col('users').findOne({ email: String(email || '').toLowerCase().trim() });
  const ahora = new Date();
  if (usuario?.bloqueado_hasta && usuario.bloqueado_hasta > ahora) {
    const min = Math.ceil((usuario.bloqueado_hasta - ahora) / 60000);
    return res.status(429).json({
      error: { codigo: 'ACCESO_BLOQUEADO', mensaje: `Demasiados intentos. Vuelve a intentar en ${min} min.` },
    });
  }
  if (!usuario || !clave || !verificarClave(clave, usuario.clave_hash)) {
    if (usuario) {
      const intentos = (usuario.intentos_fallidos || 0) + 1;
      const set = { intentos_fallidos: intentos };
      if (intentos >= config.loginMaxIntentos) {
        set.bloqueado_hasta = new Date(Date.now() + config.loginBloqueoMin * 60000);
        set.intentos_fallidos = 0;
      }
      await col('users').updateOne({ _id: usuario._id }, { $set: set });
    }
    return res.status(401).json({ error: { codigo: 'CREDENCIALES', mensaje: 'Correo o contraseña incorrectos.' } });
  }
  await col('users').updateOne(
    { _id: usuario._id },
    { $set: { intentos_fallidos: 0, bloqueado_hasta: null, ultimo_acceso: ahora } },
  );
  const token = firmar({ uid: String(usuario._id), rol: usuario.rol, exp: Date.now() + DURACION_MS });
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DURACION_MS / 1000}`,
  );
  res.json({ usuario: { nombre: usuario.nombre, email: usuario.email, rol: usuario.rol } });
}

export function logout(_req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
}

export function requiereSesion(...roles) {
  return async (req, res, next) => {
    const datos = leerToken(cookies(req)[COOKIE]);
    if (!datos) return res.status(401).json({ error: { codigo: 'SIN_SESION', mensaje: 'Inicia sesión.' } });
    if (roles.length && !roles.includes(datos.rol)) {
      return res.status(403).json({ error: { codigo: 'SIN_PERMISO', mensaje: 'No tienes acceso a esta sección.' } });
    }
    req.usuario = datos;
    next();
  };
}

export async function yo(req, res) {
  const { ObjectId } = await import('mongodb');
  const u = await col('users').findOne(
    { _id: new ObjectId(req.usuario.uid) },
    { projection: { nombre: 1, email: 1, rol: 1 } },
  );
  if (!u) return res.status(401).json({ error: { codigo: 'SIN_SESION', mensaje: 'Inicia sesión.' } });
  res.json({ usuario: u });
}
