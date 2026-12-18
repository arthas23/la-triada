import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router';
import { api } from '../api.js';
import { Logo, Mascota } from '../marca.jsx';
import Resumen from './Resumen.jsx';
import Inventario from './Inventario.jsx';
import Pedidos from './Pedidos.jsx';
import Pagina from './Pagina.jsx';
import './panel.css';

export default function Panel() {
  const [usuario, setUsuario] = useState(undefined);
  useEffect(() => { api('/auth/yo').then((r) => setUsuario(r.usuario)).catch(() => setUsuario(null)); }, []);
  if (usuario === undefined) return <div className="cargando-pantalla"><Mascota gesto="dormido" size={90} /></div>;
  if (!usuario) return <Acceso onEntrar={setUsuario} />;
  return <Escritorio usuario={usuario} onSalir={() => setUsuario(null)} />;
}

function Acceso({ onEntrar }) {
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  async function entrar(e) {
    e.preventDefault();
    setCargando(true); setError('');
    try {
      const r = await api('/auth/login', { metodo: 'POST', cuerpo: { email, clave } });
      onEntrar(r.usuario);
    } catch (er) { setError(er.message); } finally { setCargando(false); }
  }
  return (
    <div className="acceso">
      <form className="acceso-caja" onSubmit={entrar}>
        <Logo />
        <Mascota gesto={error ? 'sorpresa' : 'guino'} size={96} />
        <h1>Panel de la tienda</h1>
        <label>Correo<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={error ? true : undefined} aria-describedby={error ? 'acceso-error' : undefined} /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required aria-invalid={error ? true : undefined} aria-describedby={error ? 'acceso-error' : undefined} /></label>
        {error && <p className="error" id="acceso-error" role="alert">{error}</p>}
        <button className="boton boton-tinta ancho" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
        <Link className="boton-texto" to="/">← Volver a la tienda</Link>
      </form>
    </div>
  );
}

function Escritorio({ usuario, onSalir }) {
  const nav = useNavigate();
  const admin = usuario.rol === 'admin';
  async function salir() {
    await api('/auth/logout', { metodo: 'POST' }).catch(() => {});
    onSalir(); nav('/panel');
  }
  return (
    <div className="panel">
      <aside className="panel-lado">
        <Link to="/" className="panel-logo"><Logo compacto /></Link>
        <nav aria-label="Secciones del panel">
          {admin && <NavLink to="/panel" end>Resumen</NavLink>}
          <NavLink to="/panel/inventario">Inventario</NavLink>
          {admin && <NavLink to="/panel/pedidos">Pedidos</NavLink>}
          {admin && <NavLink to="/panel/pagina">Página y redes</NavLink>}
        </nav>
        <div className="panel-usuario">
          <span>{usuario.nombre}<small>{usuario.email}</small></span>
          <button type="button" className="boton-texto" onClick={salir}>Cerrar sesión</button>
        </div>
      </aside>
      <main className="panel-main">
        <Routes>
          <Route index element={admin ? <Resumen /> : <Inventario usuario={usuario} />} />
          <Route path="inventario" element={<Inventario usuario={usuario} />} />
          {admin && <Route path="pedidos" element={<Pedidos />} />}
          {admin && <Route path="pagina" element={<Pagina />} />}
        </Routes>
      </main>
    </div>
  );
}
