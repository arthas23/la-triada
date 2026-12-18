import { lazy, Suspense, useEffect, useState, createContext, useContext } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { api, guardarUtm } from './api.js';
import { Logo, Mascota } from './marca.jsx';
import { useBolsa } from './bolsa-estado.jsx';
import Bolsa from './Bolsa.jsx';
import Inicio from './paginas/Inicio.jsx';
import Tienda from './paginas/Tienda.jsx';
import Prenda from './paginas/Prenda.jsx';
import Vendidas from './paginas/Vendidas.jsx';
import PedidoListo from './paginas/PedidoListo.jsx';
import Privacidad from './paginas/Privacidad.jsx';

// El panel se descarga aparte: el comprador nunca baja su código.
const Panel = lazy(() => import('./panel/Panel.jsx'));

const SitioCtx = createContext(null);
export const useSitio = () => useContext(SitioCtx);

export default function App() {
  const [sitio, setSitio] = useState(null);
  const loc = useLocation();
  useEffect(() => { guardarUtm(); }, []);
  useEffect(() => { api('/sitio').then(setSitio).catch(() => setSitio({ sitio: {}, estilos: [], tipos: [] })); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  // un título por página (la ficha de cada prenda pone el suyo al cargar)
  useEffect(() => {
    const ruta = loc.pathname;
    if (ruta.startsWith('/prenda/')) return;
    const estilo = ruta.startsWith('/estilo/') && sitio?.estilos?.find((e) => ruta === `/estilo/${e.slug}`);
    const nombre = ruta === '/' ? null
      : ruta === '/tienda' ? 'Toda la tienda'
      : estilo ? `Perchero ${estilo.nombre}`
      : ruta.startsWith('/estilo/') ? 'Perchero'
      : ruta === '/vendidas' ? 'Ya se fueron'
      : ruta === '/privacidad' ? 'Aviso de privacidad'
      : ruta.startsWith('/pedido/') ? 'Tu pedido'
      : ruta.startsWith('/panel') ? 'Panel'
      : 'Página no encontrada';
    document.title = nombre ? `${nombre} · LA TRIADA` : 'LA TRIADA · Ropa con historia · Santa Cruz';
  }, [loc.pathname, sitio]);

  if (loc.pathname.startsWith('/panel')) {
    return (
      <Suspense fallback={<div className="cargando-pantalla"><Mascota gesto="dormido" size={90} /></div>}>
        <Routes><Route path="/panel/*" element={<Panel />} /></Routes>
      </Suspense>
    );
  }

  return (
    <SitioCtx.Provider value={sitio}>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Anuncio texto={sitio?.sitio?.anuncio} />
      <Cabecera estilos={sitio?.estilos || []} />
      <main id="contenido">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/tienda" element={<Tienda />} />
          <Route path="/estilo/:estilo" element={<Tienda />} />
          <Route path="/prenda/:slug" element={<Prenda />} />
          <Route path="/vendidas" element={<Vendidas />} />
          <Route path="/pedido/:codigo" element={<PedidoListo />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </main>
      <Pie />
      <Bolsa />
    </SitioCtx.Provider>
  );
}

function Anuncio({ texto }) {
  const t = texto || 'Cada prenda es única · Pedidos por WhatsApp · Entregas en Santa Cruz';
  const partes = t.split('·').map((s) => s.trim()).filter(Boolean);
  return (
    <div className="anuncio" role="note">
      <div className="anuncio-cinta" aria-hidden="true">
        {[0, 1, 2, 3].map((k) => partes.map((p, j) => <span key={`${k}-${j}`}>{p}<i>✿</i></span>))}
      </div>
      <span className="solo-lector">{t}</span>
    </div>
  );
}

function Cabecera({ estilos }) {
  const { items, setAbierta } = useBolsa();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => setMenu(false), [loc.pathname]);
  return (
    <header className="cabecera">
      <Link to="/" className="cabecera-logo" aria-label="LA TRIADA, ir al inicio"><Logo /></Link>
      <nav className={`nav ${menu ? 'abierto' : ''}`} aria-label="Principal">
        <NavLink to="/tienda" end>Toda la tienda</NavLink>
        {estilos.map((e) => (
          <NavLink key={e.slug} to={`/estilo/${e.slug}`} style={{ '--c': e.color }}>{e.nombre}</NavLink>
        ))}
        <NavLink to="/vendidas">Ya se fueron</NavLink>
      </nav>
      <div className="cabecera-acciones">
        <button
          type="button" className="boton-bolsa" onClick={() => setAbierta(true)}
          aria-label={`Abrir bolsa, ${items.length} ${items.length === 1 ? 'prenda' : 'prendas'}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          <span>Bolsa</span>
          {items.length > 0 && <b className="globo">{items.length}</b>}
        </button>
        <button type="button" className="boton-menu" aria-expanded={menu} aria-label="Menú" onClick={() => setMenu((m) => !m)}>
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}

function Pie() {
  const s = useSitio()?.sitio || {};
  const redes = (s.redes || []).filter((r) => r.visible);
  return (
    <footer className="pie">
      <div className="pie-grande" aria-hidden="true">LA TRIADA</div>
      <div className="pie-columnas">
        <div>
          <Logo />
          <p>Ropa de segunda mano con historia. Cada prenda es única y la elegimos una por una.</p>
        </div>
        <div>
          <h3>Dónde</h3>
          <p>{s.direccion || 'Santa Cruz de la Sierra, Bolivia'}</p>
          <p>{s.horario}</p>
        </div>
        <div>
          <h3>Tienda</h3>
          <p><Link to="/tienda">Toda la tienda</Link></p>
          <p><Link to="/vendidas">Ya se fueron</Link></p>
          <p><Link to="/privacidad">Aviso de privacidad</Link></p>
        </div>
        <div>
          <h3>Redes</h3>
          {redes.map((r) => (
            <p key={r.red}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.red} {r.usuario}</a> : `${r.red} ${r.usuario}`}</p>
          ))}
        </div>
      </div>
      <p className="pie-legal">© {new Date().getFullYear()} LA TRIADA · Hecho en Santa Cruz de la Sierra, Bolivia · <Link to="/panel">Panel</Link></p>
    </footer>
  );
}

function NoEncontrada() {
  return (
    <section className="vacio-pagina">
      <Mascota gesto="sorpresa" size={140} />
      <h1>Esta percha está vacía</h1>
      <p>La página que buscas no existe o la prenda ya se fue.</p>
      <Link className="boton boton-tinta" to="/tienda">Ver la tienda</Link>
    </section>
  );
}
