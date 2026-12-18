import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api, bs, evento } from '../api.js';
import { useSitio } from '../App.jsx';
import { Mascota, Simbolo } from '../marca.jsx';
import Perchero from '../Perchero.jsx';
import Tarjeta from '../Tarjeta.jsx';

export default function Inicio() {
  const datos = useSitio();
  const [productos, setProductos] = useState([]);
  const [destacados, setDestacados] = useState([]);
  const [estilo, setEstilo] = useState('todo');
  const [tono, setTono] = useState('#EFE6DA');

  useEffect(() => {
    api('/productos').then((r) => setProductos(r.productos.filter((p) => p.imagenes?.colgada)));
    api('/productos?destacados=1').then((r) => setDestacados(r.productos));
  }, []);

  const enPerchero = useMemo(
    () => (estilo === 'todo' ? productos : productos.filter((p) => p.estilo === estilo)),
    [productos, estilo],
  );
  useEffect(() => { if (enPerchero.length) evento('view_item_list', { lista: `inicio:${estilo}` }); }, [estilo, enPerchero.length]);
  const alCambiar = useCallback((p) => setTono(p.color_fondo || '#EFE6DA'), []);

  const s = datos?.sitio || {};
  const estilos = datos?.estilos || [];
  const redes = (s.redes || []).filter((r) => r.visible);

  return (
    <>
      <section className="portada" style={{ '--tono': tono }}>
        <div className="portada-texto">
          <p className="sobretitulo"><Simbolo size={22} /> Santa Cruz de la Sierra · segunda mano</p>
          <h1>{s.titular || 'Ropa con historia, colgada para ti.'}</h1>
          <p className="portada-bajada">{s.subtitular}</p>
        </div>
        <div className="filtro-perchero" role="group" aria-label="Elegir perchero">
          <button type="button" aria-pressed={estilo === 'todo'} onClick={() => setEstilo('todo')}>Todo <small>{productos.length}</small></button>
          {estilos.map((e) => (
            <button key={e.slug} type="button" aria-pressed={estilo === e.slug} onClick={() => setEstilo(e.slug)} style={{ '--c': e.color }}>
              {e.nombre} <small>{productos.filter((p) => p.estilo === e.slug).length}</small>
            </button>
          ))}
        </div>
        {enPerchero.length ? (
          <Perchero productos={enPerchero} onCambio={alCambiar} etiqueta={`Perchero ${estilo === 'todo' ? 'de toda la tienda' : estilo}`} />
        ) : (
          <div className="perchero-cargando"><Mascota gesto="dormido" size={100} /><p>Colgando la ropa…</p></div>
        )}
        <Mascota className="portada-mascota" saluda size={120} titulo="Bochi, la mascota de LA TRIADA, saluda" />
      </section>

      <section className="bloque estilos-bloque" aria-labelledby="t-estilos">
        <header className="bloque-cabeza">
          <p className="sobretitulo">Cinco percheros</p>
          <h2 id="t-estilos">¿Qué te vas a poner hoy?</h2>
        </header>
        <div className="estilos-rejilla">
          {estilos.map((e, k) => {
            const tres = productos.filter((p) => p.estilo === e.slug).slice(0, 3);
            return (
              <Link key={e.slug} to={`/estilo/${e.slug}`} className="estilo-carta" style={{ '--c': e.color }}>
                <span className="estilo-num">0{k + 1}</span>
                <span className="estilo-mini-riel" aria-hidden="true">
                  {tres.map((p) => <img key={p._id} src={p.imagenes.colgada_sm} alt="" loading="lazy" width="80" height="100" />)}
                </span>
                <span className="estilo-nombre">{e.nombre}</span>
                <span className="estilo-bajada">{e.bajada}</span>
                <span className="estilo-cuenta">{e.prendas} prendas →</span>
              </Link>
            );
          })}
        </div>
      </section>

      {destacados.length > 0 && (
        <section className="bloque" aria-labelledby="t-dest">
          <header className="bloque-cabeza fila">
            <div>
              <p className="sobretitulo">Vitrina</p>
              <h2 id="t-dest">Las que no van a durar</h2>
            </div>
            <Link className="enlace-flecha" to="/tienda">Ver todo →</Link>
          </header>
          <div className="rejilla">
            {destacados.slice(0, 8).map((p, k) => <Tarjeta key={p._id} p={p} posicion={k} lista="destacados" />)}
          </div>
        </section>
      )}

      <section className="bloque como" aria-labelledby="t-como">
        <div className="como-texto">
          <p className="sobretitulo">Sin cuentas, sin vueltas</p>
          <h2 id="t-como">Comprar es así de fácil</h2>
          <ol className="pasos">
            <li><b>Elige</b><span>Llena tu bolsa con las prendas que te gustan. Cada una es la única.</span></li>
            <li><b>Pide por WhatsApp</b><span>Deja tu nombre y número. Te guardamos las prendas 30 minutos.</span></li>
            <li><b>Coordina y estrena</b><span>Acordamos pago y entrega por chat, dentro de Santa Cruz.</span></li>
          </ol>
        </div>
        <div className="como-mascota">
          <Mascota gesto="guino" size={200} />
          <p className="globo-dialogo">¡Yo te guardo la prenda mientras escribes!</p>
        </div>
      </section>

      <section className="bloque redes" aria-labelledby="t-redes">
        <header className="bloque-cabeza">
          <p className="sobretitulo">Las redes son nuestra vitrina</p>
          <h2 id="t-redes">Lo nuevo sale primero en redes</h2>
        </header>
        <div className="redes-rejilla">
          {redes.map((r) => {
            const contenido = (
              <>
                <span className="red-nombre">{r.red}</span>
                <span className="red-usuario">{r.usuario}</span>
                <span className="red-ir">{r.url ? 'Seguir →' : 'Muy pronto'}</span>
              </>
            );
            return r.url
              ? <a key={r.red} className="red-carta" href={r.url} target="_blank" rel="noopener noreferrer">{contenido}</a>
              : <div key={r.red} className="red-carta inactiva">{contenido}</div>;
          })}
        </div>
        <div className="redes-mosaico" aria-hidden="true">
          {productos.slice(10, 22).map((p) => (
            <span key={p._id} style={{ background: p.color_fondo }}><img src={p.imagenes.colgada_sm} alt="" loading="lazy" /></span>
          ))}
        </div>
      </section>

      <section className="bloque cierre">
        <p>
          {productos.length} prendas colgadas ahora mismo
          {productos.length > 0 && <>, desde {bs(Math.min(...productos.map((p) => p.precio)))}</>}.
        </p>
        <Link className="boton boton-tinta grande" to="/tienda">Entrar a la tienda</Link>
      </section>
    </>
  );
}
