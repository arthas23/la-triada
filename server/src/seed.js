// Carga inicial de la base "la_triada".
//   npm run seed            -> crea lo que falte (no pisa prendas existentes)
//   npm run seed -- --reset -> borra prendas, estilos y tipos y los vuelve a cargar
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { conectar, col } from './db.js';
import { config, RAIZ } from './config.js';
import { hashClave } from './auth.js';
import { ESTILOS, TIPOS, PRENDAS, EXTRAS } from './catalogo.js';
import { slugify } from './util.js';

const reset = process.argv.includes('--reset');
await conectar();

const man = JSON.parse(fs.readFileSync(path.join(config.dirFotos, 'manifiesto.json'), 'utf8'));

if (reset) {
  for (const c of ['products', 'styles', 'garment_types', 'counters']) await col(c).deleteMany({});
  console.log('Colecciones de catálogo vaciadas.');
}

for (const e of ESTILOS) {
  await col('styles').updateOne({ slug: e.slug }, { $setOnInsert: { ...e, activo: true } }, { upsert: true });
}
for (const t of TIPOS) {
  await col('garment_types').updateOne({ slug: t.slug }, { $setOnInsert: t }, { upsert: true });
}

const nombreEstilo = Object.fromEntries(ESTILOS.map((e) => [e.slug, e.nombre.toLowerCase()]));
function descripcion(titulo, marca, estilo) {
  const origen = marca === 'Ropa americana' ? 'Ropa americana seleccionada' : `Marca ${marca}`;
  return `${titulo}. ${origen}, de segunda mano y revisada a mano en Santa Cruz. ` +
    `Va en nuestro perchero ${nombreEstilo[estilo]}. Es la única: cuando se va, no vuelve.`;
}

const ahora = new Date();
let n = 0, nuevas = 0;
const destacadas = new Set([
  '14 Chaqueta bomber de lentejuelas.jpg', '10 Chaqueta de cuero con chiporro.jpg', '17 Polera lila.png',
  '43 Blusa tropical.jpg', 'Prenda 8.jpg', '05 Chaqueta escocesa con chiporro.jpg',
  'Prenda 5.jpg', '37 Polera de lentejuelas a rayas.png',
]);

async function insertar(doc) {
  const existe = await col('products').findOne({ slug: doc.slug });
  if (existe) return;
  await col('products').insertOne(doc);
  nuevas++;
}

for (const [archivo, titulo, marca, talla, tipo, estilo, precio] of PRENDAS) {
  n++;
  const s = slugify(path.parse(archivo).name);
  const m = man[s];
  if (!m) { console.warn('Sin imagen procesada:', archivo); continue; }
  const dest = destacadas.has(archivo);
  await insertar({
    sku: `TRI-${String(n).padStart(4, '0')}`,
    slug: slugify(titulo),
    titulo, marca, precio, costo: null,
    descripcion: descripcion(titulo, marca, estilo),
    talla_etiqueta: talla,
    condicion: null, // por confirmar desde el panel
    medidas_cm: {},
    estilo, tipo,
    imagenes: {
      colgada: `/prendas/${s}.webp`,
      colgada_sm: `/prendas/${s}-sm.webp`,
      ficha: `/prendas/${s}-ficha.webp`,
      fotos: [],
      ancho: m.w, alto: m.h,
    },
    color_fondo: m.fondo,
    archivo_origen: archivo,
    estado_stock: 'disponible',
    estado_publicacion: 'publicada',
    publicar_en: null,
    fecha_publicacion: ahora,
    fecha_venta: null,
    reservado_hasta: null,
    reservado_orden: null,
    destacado: dest ? { desde: ahora, hasta: new Date(ahora.getTime() + 60 * 864e5), orden: n } : null,
    orden: n,
    createdAt: ahora,
    updatedAt: ahora,
  });
}

for (const x of EXTRAS) {
  n++;
  const fotos = x.fotos.map((f) => slugify(path.parse(f).name));
  const m = man[fotos[0]] || { w: 1, h: 1 };
  await insertar({
    sku: `TRI-${String(n).padStart(4, '0')}`,
    slug: slugify(x.titulo),
    titulo: x.titulo, marca: x.marca, precio: x.precio, costo: null,
    descripcion: `${x.titulo}, marca ${x.marca} según su etiqueta. Incluye su tarjeta de cuidado. De segunda mano y revisada en Santa Cruz.`,
    talla_etiqueta: x.talla, condicion: null, medidas_cm: {},
    estilo: x.estilo, tipo: x.tipo,
    imagenes: {
      colgada: null,
      colgada_sm: `/prendas/${fotos[0]}-sm.webp`,
      ficha: `/prendas/${fotos[0]}.webp`,
      fotos: fotos.map((f) => `/prendas/${f}.webp`),
      ancho: m.w, alto: m.h,
    },
    color_fondo: '#EDE6DC',
    estado_stock: 'disponible', estado_publicacion: 'publicada', publicar_en: null,
    fecha_publicacion: ahora, fecha_venta: null, reservado_hasta: null, reservado_orden: null,
    destacado: { desde: ahora, hasta: new Date(ahora.getTime() + 60 * 864e5), orden: 0 },
    orden: n, createdAt: ahora, updatedAt: ahora,
  });
}
await col('counters').updateOne({ _id: 'sku' }, { $max: { valor: n } }, { upsert: true });

await col('site_content').updateOne(
  { _id: 'sitio' },
  {
    $setOnInsert: {
      titular: 'Ropa con historia, colgada para ti.',
      subtitular: 'Piezas únicas de segunda mano, elegidas una por una en Santa Cruz de la Sierra.',
      anuncio: 'Cada prenda es única · Pedidos por WhatsApp · Entregas en Santa Cruz',
      whatsapp: '59162086076',
      direccion: 'Santa Cruz de la Sierra, Bolivia',
      horario: 'Lunes a sábado, 9:00 a 20:00',
      redes: [
        { red: 'Instagram', usuario: '@latriada', url: '', visible: true, orden: 0 },
        { red: 'TikTok', usuario: '@latriada', url: '', visible: true, orden: 1 },
        { red: 'Facebook', usuario: 'LA TRIADA', url: '', visible: true, orden: 2 },
      ],
      createdAt: ahora,
    },
  },
  { upsert: true },
);

// Usuario administrador inicial: la clave se guarda solo en server/ADMIN-ACCESO.txt
if (!(await col('users').countDocuments())) {
  const abc = 'abcdefghijkmnpqrstuvwxyz', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', num = '23456789';
  const todo = abc + ABC + num;
  const pick = (s) => s[crypto.randomInt(s.length)];
  const clave = [pick(abc), pick(ABC), pick(num), ...Array.from({ length: 13 }, () => pick(todo))].join('');
  const email = 'admin@latriada.bo';
  await col('users').insertOne({
    email, nombre: 'Administración', rol: 'admin', clave_hash: hashClave(clave),
    intentos_fallidos: 0, bloqueado_hasta: null, createdAt: ahora,
  });
  fs.writeFileSync(
    path.join(RAIZ, 'ADMIN-ACCESO.txt'),
    `Acceso inicial al panel de LA TRIADA (/panel)\r\nCorreo: ${email}\r\nContraseña: ${clave}\r\n\r\n` +
    'Guárdala en un lugar seguro y borra este archivo después.\r\n',
  );
  console.log('Usuario admin creado. Credenciales en server/ADMIN-ACCESO.txt');
}

console.log(`Prendas nuevas: ${nuevas}. Total en base: ${await col('products').countDocuments()}`);
process.exit(0);
