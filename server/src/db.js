import { MongoClient, GridFSBucket } from 'mongodb';
import { config } from './config.js';

const cliente = new MongoClient(config.mongoUri);
export let db;

export async function conectar() {
  await cliente.connect();
  db = cliente.db(config.baseDatos);
  await crearIndices();
  return db;
}

export const col = (nombre) => db.collection(nombre);

// Fotos subidas desde el panel: se guardan en la base para que no se pierdan
// en servidores con disco temporal (Render, Railway...).
export const fotos = () => new GridFSBucket(db, { bucketName: 'fotos' });

async function crearIndices() {
  const p = col('products');
  await p.createIndex({ slug: 1 }, { unique: true });
  await p.createIndex({ sku: 1 }, { unique: true });
  // catálogo: igualdad -> orden (regla ESR)
  await p.createIndex({ estado_publicacion: 1, estilo: 1, tipo: 1, orden: 1 });
  await p.createIndex({ estado_stock: 1, reservado_hasta: 1 });
  await p.createIndex({ titulo: 'text', descripcion: 'text', marca: 'text' }, { default_language: 'spanish' });
  await col('orders').createIndex({ codigo_orden: 1 }, { unique: true });
  await col('orders').createIndex(
    { idempotency_key: 1 },
    { unique: true, partialFilterExpression: { idempotency_key: { $type: 'string' } } },
  );
  await col('orders').createIndex({ estado_flujo: 1, reserva_expira: 1 });
  await col('customers').createIndex({ telefono: 1 }, { unique: true });
  await col('users').createIndex({ email: 1 }, { unique: true });
  await col('styles').createIndex({ slug: 1 }, { unique: true });
  await col('garment_types').createIndex({ slug: 1 }, { unique: true });
}

export async function siguiente(nombre) {
  const r = await col('counters').findOneAndUpdate(
    { _id: nombre },
    { $inc: { valor: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return r.valor;
}
