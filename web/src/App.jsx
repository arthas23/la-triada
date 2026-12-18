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
      <Cabecera estilos={sitio?.estilos || []} vendidas={sitio?.vendidas || 0} />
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

function Cabecera({ estilos, vendidas }) {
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
        {vendidas > 0 && <NavLink to="/vendidas">Ya se fueron</NavLink>}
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
  const datos = useSitio();
  const s = datos?.sitio || {};
  const estilos = datos?.estilos || [];
  const redes = (s.redes || []).filter((r) => r.visible && r.url);
  return (
    <footer className="pie">
      {/* la pared del fondo de la tienda: el riel cierra la página y Bochi cuelga de él */}
      <div className="pie-escena">
        <div className="pie-riel" aria-hidden="true" />
        <Link to="/" className="pie-marca" aria-label="LA TRIADA, volver al inicio">
          <span className="pie-bochi" aria-hidden="true">
            <svg className="pie-gancho" viewBox="0 0 40 46">
              <path d="M20 46 V29 C20 24.5 30 22.5 30 13 C30 5.5 25.5 1.7 20 1.7 C14.5 1.7 10 5.5 10 11 C10 14 11.5 16 13.5 16.5" />
            </svg>
            <Mascota gesto="guino" saluda size={118} />
          </span>
          <span className="pie-nombre">
            <span className="pie-nombre-grande">LA TRIADA</span>
            <span className="pie-nombre-bajada">ropa con historia · Santa Cruz</span>
          </span>
        </Link>
      </div>

      <p className="pie-frase">La ropa merece <em>otra vuelta.</em></p>

      <div className="pie-columnas">
        <nav aria-labelledby="pie-percheros">
          <h2 id="pie-percheros">Los percheros</h2>
          <ul>
            {estilos.map((e) => (
              <li key={e.slug}><Link to={`/estilo/${e.slug}`}><i style={{ background: e.color }} />{e.nombre}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="pie-tienda">
          <h2 id="pie-tienda">La tienda</h2>
          <ul>
            <li><Link to="/tienda">Toda la tienda</Link></li>
            {datos?.vendidas > 0 && <li><Link to="/vendidas">Ya se fueron</Link></li>}
            <li><Link to="/privacidad">Aviso de privacidad</Link></li>
          </ul>
        </nav>
        <div>
          <h2>Dónde</h2>
          <p>{s.direccion || 'Santa Cruz de la Sierra, Bolivia'}</p>
          {s.horario && <p>{s.horario}</p>}
          <p className="pie-nota">Los pedidos se cierran por WhatsApp, desde tu bolsa.</p>
          {redes.length > 0 && (
            <ul className="pie-redes">
              {redes.map((r) => <li key={r.red}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.red}</a></li>)}
            </ul>
          )}
        </div>
      </div>

      <div className="pie-legal">
        <span className="pie-puntos" aria-hidden="true"><i /><i /><i /></span>
        <p>© {new Date().getFullYear()} LA TRIADA · Hecho en Santa Cruz de la Sierra, Bolivia</p>
        <Link to="/panel">Panel</Link>
      </div>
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
