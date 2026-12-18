import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, bs, evento } from '../api.js';
import { useSitio } from '../App.jsx';
import { useBolsa } from '../bolsa-estado.jsx';
import { Mascota } from '../marca.jsx';
import Tarjeta from '../Tarjeta.jsx';
import Colgado from '../Colgado.jsx';

export default function Prenda() {
  const { slug } = useParams();
  const datos = useSitio();
  const { agregar, tiene } = useBolsa();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [foto, setFoto] = useState(0);
  const [copiado, setCopiado] = useState(false);
  const colgante = useRef(null);
  const acciones = useRef(null);
  const [verBarra, setVerBarra] = useState(false);

  useEffect(() => {
    setR(null); setError(null); setFoto(0);
    api(`/productos/${slug}`)
      .then((x) => { setR(x); document.title = `${x.producto.titulo} · LA TRIADA`; evento('view_item', { id: x.producto._id, estilo: x.producto.estilo, tipo: x.producto.tipo, precio: x.producto.precio }); })
      .catch((e) => { setError(e); document.title = 'Prenda no encontrada · LA TRIADA'; });
  }, [slug]);

  useEffect(() => {
    if (!r || !colgante.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    colgante.current.animate(
      [{ transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(1deg)' }, { transform: 'rotate(0)' }],
      { duration: 1800, easing: 'ease-out' },
    );
  }, [r]);

  // En el celular, cuando los botones de compra salen de la pantalla, aparece una barra fija abajo.
  useEffect(() => {
    const el = acciones.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVerBarra(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [r]);

  if (error) {
    return (
      <section className="vacio-pagina">
        <Mascota gesto="sorpresa" size={130} />
        <h1>Esta prenda ya no está colgada</h1>
        <p>{error.message}</p>
        <Link className="boton boton-tinta" to="/tienda">Ver otras prendas</Link>
      </section>
    );
  }
  if (!r) return <div className="ficha cargando"><div className="ficha-foto esqueleto" /></div>;

  const p = r.producto;
  const estilo = datos?.estilos?.find((e) => e.slug === p.estilo);
  const tipo = datos?.tipos?.find((t) => t.slug === p.tipo);
  const fotos = [
    p.imagenes.colgada && { src: p.imagenes.colgada, tipo: 'colgada', alt: p.titulo },
    { src: p.imagenes.ficha, tipo: 'ficha', alt: `${p.titulo}, ficha con nombre, marca y talla` },
    ...(p.imagenes.fotos || []).slice(1).map((src, k) => ({ src, tipo: 'foto', alt: `${p.titulo}, foto ${k + 2}` })),
  ].filter(Boolean);
  const actual = fotos[foto] || fotos[0];
  const disponible = p.estado_stock === 'disponible';

  async function compartir() {
    const url = `${location.origin}/prenda/${p.slug}?utm_source=compartido&utm_medium=social&utm_campaign=prenda`;
    const texto = `${p.titulo} en LA TRIADA · ${bs(p.precio)}`;
    if (navigator.share) {
      try { await navigator.share({ title: p.titulo, text: texto, url }); } catch { /* cancelado */ }
    } else {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    }
  }

  return (
    <>
      <article className="ficha">
        <div className="ficha-galeria">
          <div className={`ficha-foto ${actual.tipo}`} style={{ '--fondo': p.color_fondo }}>
            {actual.tipo === 'colgada' ? (
              <>
                <span className="ficha-riel" aria-hidden="true" />
                <Colgado p={p} ref={colgante} grande alt={actual.alt} carga="eager" />
              </>
            ) : <img src={actual.src} alt={actual.alt} />}
          </div>
          {fotos.length > 1 && (
            <div className="ficha-miniaturas" role="group" aria-label="Fotos de la prenda">
              {fotos.map((f, k) => (
                <button key={f.src} type="button" aria-pressed={k === foto} onClick={() => setFoto(k)} style={{ '--fondo': p.color_fondo }}>
                  <img src={f.tipo === 'colgada' ? p.imagenes.colgada_sm : f.src} alt={`Ver foto ${k + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ficha-datos">
          <nav className="migas" aria-label="Ruta">
            <Link to="/tienda">Tienda</Link> / {estilo && <Link to={`/estilo/${estilo.slug}`}>{estilo.nombre}</Link>}
          </nav>
          <p className="ficha-marca">{p.marca}</p>
          <h1>{p.titulo}</h1>
          <p className="ficha-precio">{bs(p.precio)}</p>

          <div className="ficha-acciones" ref={acciones}>
            <button type="button" className="boton boton-tinta grande" disabled={!disponible || tiene(p._id)} onClick={() => agregar(p)}>
              {tiene(p._id) ? 'Ya está en tu bolsa' : disponible ? 'Llevar a la bolsa' : 'Reservada por ahora'}
            </button>
            <button type="button" className="boton boton-borde" onClick={compartir}>{copiado ? 'Enlace copiado' : 'Compartir'}</button>
          </div>

          <div className="pieza-unica">
            <Mascota gesto={disponible ? 'guino' : 'sorpresa'} size={58} />
            <p>
              {disponible
                ? <><b>Pieza única.</b> Hay una sola. Si te gusta, llévala a la bolsa antes de que otra persona la pida.</>
                : <><b>Está reservada.</b> Alguien la pidió hace un rato. Si no confirma en 30 minutos, vuelve al perchero.</>}
            </p>
          </div>

          <dl className="ficha-tabla">
            <div><dt>Talla</dt><dd>{p.talla_etiqueta || 'Sin etiqueta: pídenos las medidas'}</dd></div>
            <div><dt>Tipo</dt><dd>{tipo?.nombre || p.tipo}</dd></div>
            <div><dt>Perchero</dt><dd>{estilo?.nombre || p.estilo}</dd></div>
            <div><dt>Condición</dt><dd>{p.condicion ? <Condicion n={p.condicion} /> : 'Revisada a mano. Te mandamos fotos de cerca por WhatsApp.'}</dd></div>
            {p.medidas_cm && Object.keys(p.medidas_cm).length > 0 && (
              <div><dt>Medidas</dt><dd>{Object.entries(p.medidas_cm).map(([k, v]) => `${k} ${v} cm`).join(' · ')}</dd></div>
            )}
            <div><dt>Código</dt><dd>{p.sku}</dd></div>
          </dl>
          <p className="ficha-desc">{p.descripcion}</p>
        </div>
      </article>

      <div className={`barra-compra${verBarra ? ' visible' : ''}`} aria-hidden={!verBarra}>
        <div className="barra-compra-dato">
          <span className="barra-compra-titulo">{p.titulo}</span>
          <span className="barra-compra-precio">{bs(p.precio)}</span>
        </div>
        <button type="button" className="boton boton-tinta" tabIndex={verBarra ? 0 : -1} disabled={!disponible || tiene(p._id)} onClick={() => agregar(p)}>
          {tiene(p._id) ? 'En tu bolsa' : disponible ? 'Llevar a la bolsa' : 'Reservada'}
        </button>
      </div>

      {r.relacionadas.length > 0 && (
        <section className="bloque" aria-labelledby="t-rel">
          <header className="bloque-cabeza"><h2 id="t-rel">También te puede gustar</h2></header>
          <div className="rejilla">{r.relacionadas.slice(0, 4).map((x, k) => <Tarjeta key={x._id} p={x} posicion={k} lista="relacionadas" />)}</div>
        </section>
      )}
    </>
  );
}

function Condicion({ n }) {
  return (
    <span className="condicion" aria-label={`Condición ${n} de 10`}>
      {Array.from({ length: 10 }, (_, k) => <i key={k} className={k < n ? 'llena' : ''} />)} <b>{n}/10</b>
    </span>
  );
}
