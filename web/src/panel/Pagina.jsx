import { useEffect, useState } from 'react';
import { api } from '../api.js';

const EJEMPLO_URL = { instagram: 'https://instagram.com/latriada', tiktok: 'https://tiktok.com/@latriada', facebook: 'https://facebook.com/latriada' };
const ejemploUrl = (red) => EJEMPLO_URL[String(red || '').toLowerCase().replace(/[^a-z]/g, '')] || 'https://…';

function Chevron({ arriba }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={arriba ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
    </svg>
  );
}

export default function Pagina() {
  const [s, setS] = useState(null);
  const [estilos, setEstilos] = useState([]);
  const [msg, setMsg] = useState('');
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { api('/admin/sitio').then((r) => { setS(r.sitio); setEstilos(r.estilos); }); }, []);
  if (!s) return <p>Cargando…</p>;

  const cambiarS = (nuevo) => { setS(nuevo); setSucio(true); setMsg(''); };
  const cambiarEstilos = (nuevo) => { setEstilos(nuevo); setSucio(true); setMsg(''); };
  const set = (k) => (e) => cambiarS({ ...s, [k]: e.target.value });
  const setRed = (i, k, v) => cambiarS({ ...s, redes: s.redes.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });
  const setEstilo = (i, k, v) => cambiarEstilos(estilos.map((y, j) => (j === i ? { ...y, [k]: v } : y)));
  const mover = (i, d) => {
    const r = [...s.redes]; const j = i + d;
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]]; cambiarS({ ...s, redes: r });
  };

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    try {
      const r = await api('/admin/sitio', { metodo: 'PUT', cuerpo: s });
      setS(r.sitio);
      await Promise.all(estilos.map((x) => api(`/admin/estilos/${x.slug}`, { metodo: 'PATCH', cuerpo: { nombre: x.nombre, bajada: x.bajada, descripcion: x.descripcion, activo: x.activo } })));
      setSucio(false);
      setMsg('Guardado. Ya se ve en la tienda.');
    } catch (er) { setMsg(er.message); } finally { setGuardando(false); }
  }

  return (
    <form onSubmit={guardar} className="pagina-form">
      <header className="panel-cabeza"><h1>Página y redes</h1></header>
      <section className="tarjeta-panel formulario">
        <h2>Pedidos</h2>
        <label>WhatsApp de la tienda (con 591)
          <input value={s.whatsapp} onChange={set('whatsapp')} inputMode="tel" placeholder="59162086076" />
          <small>Los pedidos llegan a este número.</small>
        </label>
      </section>
      <section className="tarjeta-panel formulario">
        <h2>Portada</h2>
        <label>Titular<input value={s.titular} onChange={set('titular')} /></label>
        <label>Bajada<textarea rows="2" value={s.subtitular} onChange={set('subtitular')} /></label>
        <label>Cinta de anuncios (separa con ·)<input value={s.anuncio} onChange={set('anuncio')} /></label>
        <label>Dirección<input value={s.direccion} onChange={set('direccion')} /></label>
        <label>Horario<input value={s.horario} onChange={set('horario')} /></label>
      </section>
      <section className="tarjeta-panel formulario">
        <h2>Redes sociales</h2>
        {s.redes.map((r, i) => {
          const nombre = r.red || `red ${i + 1}`;
          return (
            <div key={i} className="fila-red">
              <input value={r.red} onChange={(e) => setRed(i, 'red', e.target.value)} aria-label={`Red ${i + 1}`} placeholder="Instagram" />
              <input value={r.usuario} onChange={(e) => setRed(i, 'usuario', e.target.value)} aria-label={`Usuario en ${nombre}`} placeholder="@latriada" />
              <input className="fila-red-url" value={r.url} onChange={(e) => setRed(i, 'url', e.target.value)} placeholder={ejemploUrl(r.red)} aria-label={`Enlace de ${nombre}`} inputMode="url" />
              <div className="fila-red-acciones">
                <label className="casilla-chica"><input type="checkbox" checked={r.visible} onChange={(e) => setRed(i, 'visible', e.target.checked)} /> Visible</label>
                <button type="button" className="boton-icono" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir ${nombre}`}><Chevron arriba /></button>
                <button type="button" className="boton-icono" onClick={() => mover(i, 1)} disabled={i === s.redes.length - 1} aria-label={`Bajar ${nombre}`}><Chevron /></button>
                <button type="button" className="boton-texto boton-quitar" onClick={() => cambiarS({ ...s, redes: s.redes.filter((_, j) => j !== i) })} aria-label={`Quitar ${nombre}`}>Quitar</button>
              </div>
            </div>
          );
        })}
        <button type="button" className="boton boton-borde" onClick={() => cambiarS({ ...s, redes: [...s.redes, { red: '', usuario: '', url: '', visible: true }] })}>+ Agregar red</button>
      </section>
      <section className="tarjeta-panel formulario">
        <h2>Percheros (estilos)</h2>
        {estilos.map((x, i) => (
          <div key={x.slug} className="fila-estilo">
            <span className="punto-color" style={{ background: x.color }} aria-hidden="true" />
            <input value={x.nombre} onChange={(e) => setEstilo(i, 'nombre', e.target.value)} aria-label={`Nombre del perchero ${x.nombre || x.slug}`} />
            <input value={x.bajada} onChange={(e) => setEstilo(i, 'bajada', e.target.value)} aria-label={`Bajada del perchero ${x.nombre || x.slug}`} />
            <label className="casilla-chica"><input type="checkbox" checked={x.activo} onChange={(e) => setEstilo(i, 'activo', e.target.checked)} /> Activo</label>
          </div>
        ))}
      </section>
      <div className="barra-guardar">
        <p className="nota" role="status" aria-live="polite">{msg || (sucio ? 'Cambios sin guardar' : '')}</p>
        <button className="boton boton-tinta" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  );
}
