import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = path.join(RAIZ, '.env');

function leerEnv() {
  if (!fs.existsSync(ENV)) return {};
  const out = {};
  for (const linea of fs.readFileSync(ENV, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return out;
}

// Primera ejecución: crea .env con un secreto de sesión aleatorio.
if (!fs.existsSync(ENV)) {
  const ej = fs.readFileSync(path.join(RAIZ, '.env.example'), 'utf8');
  fs.writeFileSync(ENV, ej.replace('SESSION_SECRET=', 'SESSION_SECRET=' + crypto.randomBytes(32).toString('hex')));
}

const env = { ...leerEnv(), ...process.env };

export const config = {
  puerto: Number(env.PORT || 4000),
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  baseDatos: env.MONGODB_DB || 'la_triada',
  secreto: env.SESSION_SECRET,
  reservaMinutos: Number(env.RESERVA_MINUTOS || 30),
  loginMaxIntentos: Number(env.LOGIN_MAX_INTENTOS || 5),
  loginBloqueoMin: Number(env.LOGIN_BLOQUEO_MIN || 15),
  moneda: env.CURRENCY_CODE || 'BOB',
  dirFotos: path.join(RAIZ, 'public', 'prendas'),
  dirWeb: path.resolve(RAIZ, '..', 'web', 'dist'),
  python: env.PYTHON || 'python',
  // En producción (HTTPS): COOKIE_SECURE=true y TRUST_PROXY=1 si hay un proxy delante.
  cookieSegura: env.COOKIE_SECURE === 'true',
  trustProxy: Number(env.TRUST_PROXY || 0),
  recortador: path.resolve(RAIZ, '..', 'tools', 'recortar.py'),
};

if (!config.secreto || config.secreto.length < 32) {
  throw new Error('SESSION_SECRET falta o es muy corto en server/.env');
}
