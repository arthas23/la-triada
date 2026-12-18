// Lo que ven Google, WhatsApp y Facebook antes de que corra el JavaScript de la tienda:
// robots.txt, sitemap.xml y, en cada página, título, descripción, imagen y datos estructurados.
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { col } from './db.js';
import { config } from './config.js';

const NOMBRE = 'LA TRIADA';
const DESCRIPCION = 'Ropa con historia en Santa Cruz de la Sierra: piezas únicas elegidas una por una, colgadas en cinco percheros. Arma tu bolsa y pide por WhatsApp.';

// Código público de Google Search Console (queda visible en el HTML; no es un secreto).
const VERIFICACION_GOOGLE = process.env.GOOGLE_SITE_VERIFICATION || 'Ez_alY_0Aduhi1tECMBork_J2RQe6v9bHML3MqNMQN8';

const r = Router();

const base = (req) => (process.env.SITIO_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sinVersion = (u) => String(u || '').split('?')[0];

r.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /panel\nDisallow: /api/\nDisallow: /pedido/\n\nSitemap: ${base(req)}/sitemap.xml\n`,
  );
});

r.get('/sitemap.xml', async (req, res) => {
  const b = base(req);
  const [estilos, prendas] = await Promise.all([
    col('styles').find({ activo: true }, { projection: { slug: 1 } }).toArray(),
    col('products')
      .find({ estado_publicacion: 'publicada', estado_stock: { $ne: 'vendida' } }, { projection: { slug: 1, titulo: 1, updatedAt: 1, 'imagenes.colgada': 1 } })
      .sort({ orden: 1 }).toArray(),
  ]);
  const url = (loc, extra = '', prioridad = '0.6') => `  <url><loc>${esc(loc)}</loc>${extra}<priority>${prioridad}</priority></url>`;
  const filas = [
    url(`${b}/`, '', '1.0'),
    url(`${b}/tienda`, '', '0.9'),
    ...estilos.map((e) => url(`${b}/estilo/${e.slug}`, '', '0.8')),
    ...prendas.map((p) => url(
      `${b}/prenda/${p.slug}`,
      (p.updatedAt ? `<lastmod>${new Date(p.updatedAt).toISOString().slice(0, 10)}</lastmod>` : '') +
      (p.imagenes?.colgada ? `<image:image><image:loc>${esc(b + sinVersion(p.imagenes.colgada))}</image:loc></image:image>` : ''),
    )),
  ];
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${filas.join('\n')}\n</urlset>\n`,
  );
});

export default r;

// ---------- index.html con los datos de cada página ----------
let plantilla = null;
function leerPlantilla() {
  if (!plantilla || process.env.NODE_ENV !== 'production') plantilla = fs.readFileSync(path.join(config.dirWeb, 'index.html'), 'utf8');
  return plantilla;
}

function tienda(b, sitio) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    name: NOMBRE,
    url: `${b}/`,
    logo: `${b}/og.jpg`,
    image: `${b}/og.jpg`,
    description: DESCRIPCION,
    priceRange: 'Bs 30 – Bs 180',
    currenciesAccepted: 'BOB',
    address: { '@type': 'PostalAddress', addressLocality: 'Santa Cruz de la Sierra', addressRegion: 'Santa Cruz', addressCountry: 'BO' },
    ...(sitio?.horario ? { openingHours: 'Mo-Sa 09:00-20:00' } : {}),
    ...(sitio?.whatsapp ? { telephone: `+${sitio.whatsapp}` } : {}),
    sameAs: (sitio?.redes || []).filter((x) => x.visible && x.url).map((x) => x.url),
  };
}

/** Devuelve [estado HTTP, html] para una ruta de la tienda. */
export async function paginaHtml(req) {
  const b = base(req);
  const ruta = req.path;
  let titulo = `${NOMBRE} · Ropa con historia · Santa Cruz`;
  let descripcion = DESCRIPCION;
  let imagen = `${b}/og.jpg`;
  let tipo = 'website';
  let indexar = true;
  let estado = 200;
  const datos = [];

  if (ruta === '/' || ruta === '') {
    const sitio = await col('site_content').findOne({ _id: 'sitio' });
    datos.push(tienda(b, sitio));
  } else if (ruta === '/tienda') {
    titulo = `Toda la tienda · ${NOMBRE}`;
    descripcion = 'Todas las prendas colgadas ahora mismo en LA TRIADA, Santa Cruz: blusas, poleras, chaquetas, chompas y más. Cada una es la única que hay.';
  } else if (ruta.startsWith('/estilo/')) {
    const e = await col('styles').findOne({ slug: ruta.split('/')[2], activo: true });
    if (e) { titulo = `${e.nombre} · ${NOMBRE}`; descripcion = `${e.descripcion} Perchero ${e.nombre} de LA TRIADA, Santa Cruz.`; }
    else { estado = 404; indexar = false; }
  } else if (ruta.startsWith('/prenda/')) {
    const p = await col('products').findOne({ slug: ruta.split('/')[2], estado_publicacion: 'publicada' });
    if (p) {
      const precio = `Bs ${p.precio}`;
      titulo = `${p.titulo} · ${precio} · ${NOMBRE}`;
      descripcion = `${p.titulo}${p.talla_etiqueta ? `, talla ${p.talla_etiqueta}` : ''}, ${precio}. Pieza única en LA TRIADA, Santa Cruz. Pídela por WhatsApp.`;
      if (p.imagenes?.colgada) imagen = b + sinVersion(p.imagenes.colgada);
      tipo = 'product';
      datos.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.titulo,
        description: p.descripcion || descripcion,
        sku: p.sku,
        image: [imagen, p.imagenes?.ficha && b + sinVersion(p.imagenes.ficha)].filter(Boolean),
        brand: { '@type': 'Brand', name: p.marca || NOMBRE },
        offers: {
          '@type': 'Offer',
          url: `${b}/prenda/${p.slug}`,
          priceCurrency: 'BOB',
          price: p.precio,
          availability: p.estado_stock === 'vendida' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
          seller: { '@type': 'Organization', name: NOMBRE },
        },
      });
    } else { estado = 404; indexar = false; titulo = `Prenda no encontrada · ${NOMBRE}`; }
  } else if (ruta === '/vendidas') {
    titulo = `Ya se fueron · ${NOMBRE}`;
  } else if (ruta === '/privacidad') {
    titulo = `Aviso de privacidad · ${NOMBRE}`;
  } else {
    // panel, pedidos y rutas desconocidas no van a Google
    indexar = false;
    if (!ruta.startsWith('/panel') && !ruta.startsWith('/pedido/')) estado = 404;
  }

  const canonica = `${b}${ruta === '/' ? '/' : ruta}`;
  const cabeza = [
    `<link rel="canonical" href="${esc(canonica)}" />`,
    indexar ? '' : '<meta name="robots" content="noindex" />',
    `<meta property="og:site_name" content="${NOMBRE}" />`,
    `<meta property="og:locale" content="es_BO" />`,
    `<meta property="og:type" content="${tipo}" />`,
    `<meta property="og:title" content="${esc(titulo)}" />`,
    `<meta property="og:description" content="${esc(descripcion)}" />`,
    `<meta property="og:url" content="${esc(canonica)}" />`,
    `<meta property="og:image" content="${esc(imagen)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    // código de Google Search Console (variable GOOGLE_SITE_VERIFICATION en Render)
    `<meta name="google-site-verification" content="${esc(VERIFICACION_GOOGLE)}" />`,
    ...datos.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n    ');

  const html = leerPlantilla()
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(descripcion)}" />`)
    .replace('</head>', `    ${cabeza}\n  </head>`);
  return [estado, html];
}
