import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api, evento } from '../api.js';
import { useSitio } from '../App.jsx';
import { Mascota } from '../marca.jsx';
import Tarjeta from '../Tarjeta.jsx';
import Perchero from '../Perchero.jsx';

const PRECIOS = [
  { id: 'hasta60', nombre: 'Hasta Bs 60', min: 0, max: 60 },
  { id: '61a100', nombre: 'Bs 61 a 100', min: 61, max: 100 },
  { id: '101a150', nombre: 'Bs 101 a 150', min: 101, max: 150 },
  { id: 'mas150', nombre: 'Más de Bs 150', min: 151, max: Infinity },
];
const ORDEN_TALLAS = ['XS', 'S', 'S/M', 'M', 'M/L', 'L', 'XL', 'G', '2XL/3XL'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Tienda() {
  const { estilo } = useParams();
  const datos = useSitio();
  const [params, setParams] = useSearchParams();
  const [todos, setTodos] = useState(null);
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const vista = params.get('vista') || 'rejilla';

  useEffect(() => {
    setTodos(null);
    api(`/productos${estilo ? `?estilo=${estilo}` : ''}`).then((r) => setTodos(r.productos));
  }, [estilo]);

  const sel = (k) => (params.get(k) ? params.get(k).split(',') : []);
  const tipos = sel('tipo'), tallas = sel('talla'), precios = sel('precio');
  const soloDisp = params.get('disponible') === '1';
  const q = params.get('q') || '';

  function cambiar(k, valor, multiple = true) {
    const p = new URLSearchParams(params);
    if (multiple) {
      const actual = sel(k);
      const nuevo = actual.includes(valor) ? actual.filter((x) => x !== valor) : [...actual, valor];
      nuevo.length ? p.set(k, nuevo.join(',')) : p.delete(k);
    } else if (valor) p.set(k, valor); else p.delete(k);
    setParams(p, { replace: true });
  }

  const filtrados = useMemo(() => {
    if (!todos) return [];
    const nq = norm(q);
    return todos.filter((p) =>
      (!tipos.length || tipos.includes(p.tipo)) &&
      (!tallas.length || tallas.includes(p.talla_etiqueta || 'sin-talla')) &&
      (!precios.length || precios.some((id) => { const r = PRECIOS.find((x) => x.id === id); return r && p.precio >= r.min && p.precio <= r.max; })) &&
      (!soloDisp || p.estado_stock === 'disponible') &&
      (!nq || norm(`${p.titulo} ${p.marca} ${p.descripcion}`).includes(nq)));
  }, [todos, params]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (todos) evento('view_item_list', { lista: estilo || 'tienda', filtros: Object.fromEntries(params) });
  }, [todos, params, estilo]);

  const infoEstilo = datos?.estilos?.find((e) => e.slug === estilo);
  const nombreTipo = Object.fromEntries((datos?.tipos || []).map((t) => [t.slug, t.nombre]));

  const opcionesTipo = useMemo(() => contar(todos, (p) => p.tipo), [todos]);
  const opcionesTalla = useMemo(() => {
    const c = contar(todos, (p) => p.talla_etiqueta || 'sin-talla');
    return c.sort((a, b) => rango(a[0]) - rango(b[0]));
  }, [todos]);

  const chips = [
    ...tipos.map((t) => ({ k: 'tipo', v: t, txt: nombreTipo[t] || t })),
    ...tallas.map((t) => ({ k: 'talla', v: t, txt: t === 'sin-talla' ? 'Sin talla en etiqueta' : `Talla ${t}` })),
    ...precios.map((t) => ({ k: 'precio', v: t, txt: PRECIOS.find((x) => x.id === t)?.nombre })),
    ...(soloDisp ? [{ k: 'disponible', v: null, txt: 'Solo disponibles', unico: true }] : []),
    ...(q ? [{ k: 'q', v: null, txt: `“${q}”`, unico: true }] : []),
  ];

  const filtros = (
    <div className="filtros-cuerpo">
      <fieldset>
        <legend>Tipo de prenda</legend>
        {opcionesTipo.map(([t, n]) => (
          <label key={t} className="opcion">
            <input type="checkbox" checked={tipos.includes(t)} onChange={() => cambiar('tipo', t)} />
            <span>{nombreTipo[t] || t}</span><small>{n}</small>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Talla</legend>
        <div className="tallas">
          {opcionesTalla.map(([t]) => (
            <label key={t} className="opcion-talla">
              <input type="checkbox" checked={tallas.includes(t)} onChange={() => cambiar('talla', t)} />
              <span>{t === 'sin-talla' ? 'Sin etiqueta' : t}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Precio</legend>
        {PRECIOS.map((r) => (
          <label key={r.id} className="opcion">
            <input type="checkbox" checked={precios.includes(r.id)} onChange={() => cambiar('precio', r.id)} />
            <span>{r.nombre}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Disponibilidad</legend>
        <label className="opcion">
          <input type="checkbox" checked={soloDisp} onChange={() => cambiar('disponible', soloDisp ? '' : '1', false)} />
          <span>Ocultar reservadas</span>
        </label>
      </fieldset>
    </div>
  );

  return (
    <div className="tienda" style={infoEstilo ? { '--c': infoEstilo.color } : undefined}>
      <header className="tienda-cabeza">
        <nav className="migas" aria-label="Ruta"><Link to="/">Inicio</Link> / {infoEstilo ? <><Link to="/tienda">Tienda</Link> / <span>{infoEstilo.nombre}</span></> : <span>Tienda</span>}</nav>
        <h1>{infoEstilo ? infoEstilo.nombre : 'Toda la tienda'}</h1>
        <p>{infoEstilo ? infoEstilo.descripcion : 'Todas las prendas colgadas ahora mismo. Cada una es la única que hay.'}</p>
        {!estilo && (
          <div className="estilos-chips">
            {(datos?.estilos || []).map((e) => <Link key={e.slug} to={`/estilo/${e.slug}`} style={{ '--c': e.color }}>{e.nombre}</Link>)}
          </div>
        )}
      </header>

      <div className="tienda-barra">
        <label className="buscador">
          <span className="solo-lector">Buscar prendas</span>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input type="search" placeholder="Buscar: jean, encaje, Zara…" value={q} onChange={(e) => cambiar('q', e.target.value, false)} />
        </label>
        <button type="button" className="boton boton-borde solo-movil" onClick={() => setHojaAbierta(true)}>
          Filtros{chips.length ? ` (${chips.length})` : ''}
        </button>
        <div className="vista-cambio" role="group" aria-label="Cómo ver las prendas">
          <button type="button" aria-pressed={vista === 'rejilla'} onClick={() => cambiar('vista', '', false)}>Rejilla</button>
          <button type="button" aria-pressed={vista === 'perchero'} onClick={() => cambiar('vista', 'perchero', false)}>Perchero</button>
        </div>
      </div>

      <div className="tienda-cuerpo">
        <aside className="filtros-lado" aria-label="Filtros">{filtros}</aside>
        <section className="tienda-resultados" aria-live="polite">
          <div className="resultados-cabeza">
            <p><b>{filtrados.length}</b> {filtrados.length === 1 ? 'prenda' : 'prendas'}</p>
            {chips.length > 0 && (
              <ul className="chips">
                {chips.map((c) => (
                  <li key={`${c.k}-${c.v}`}>
                    <button type="button" onClick={() => cambiar(c.k, c.unico ? '' : c.v, !c.unico)} aria-label={`Quitar filtro ${c.txt}`}>{c.txt} <span aria-hidden="true">×</span></button>
                  </li>
                ))}
                <li><button type="button" className="limpiar" onClick={() => setParams(vista === 'perchero' ? { vista } : {}, { replace: true })}>Limpiar todo</button></li>
              </ul>
            )}
          </div>
          {todos === null ? (
            <div className="rejilla">{Array.from({ length: 8 }, (_, k) => <div key={k} className="tarjeta esqueleto" />)}</div>
          ) : !filtrados.length ? (
            <div className="vacio">
              <Mascota gesto="sorpresa" size={110} />
              <p>No hay prendas con esos filtros. Prueba quitando alguno.</p>
            </div>
          ) : vista === 'perchero' ? (
            <div className="perchero-en-tienda">
              <Perchero productos={filtrados.filter((p) => p.imagenes?.colgada)} etiqueta={infoEstilo?.nombre || 'Tienda'} />
            </div>
          ) : (
            <div className="rejilla">
              {filtrados.map((p, k) => <Tarjeta key={p._id} p={p} posicion={k} lista={estilo || 'tienda'} />)}
            </div>
          )}
        </section>
      </div>

      <div className={`hoja ${hojaAbierta ? 'visible' : ''}`} role="dialog" aria-modal="true" aria-label="Filtros" inert={!hojaAbierta || undefined}>
        <div className="hoja-fondo" onClick={() => setHojaAbierta(false)} />
        <div className="hoja-panel">
          <header><h2>Filtros</h2><button type="button" className="cerrar" onClick={() => setHojaAbierta(false)} aria-label="Cerrar filtros">×</button></header>
          {filtros}
          <button type="button" className="boton boton-tinta ancho" onClick={() => setHojaAbierta(false)}>Ver {filtrados.length} resultados</button>
        </div>
      </div>
    </div>
  );
}

function contar(lista, clave) {
  const m = new Map();
  for (const p of lista || []) m.set(clave(p), (m.get(clave(p)) || 0) + 1);
  return [...m.entries()];
}
function rango(t) {
  const i = ORDEN_TALLAS.indexOf(t);
  if (i >= 0) return i;
  if (t === 'sin-talla') return 999;
  return 100 + (parseInt(t, 10) || 0);
}
