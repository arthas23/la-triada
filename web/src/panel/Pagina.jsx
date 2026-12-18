import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Pagina() {
  const [s, setS] = useState(null);
  const [estilos, setEstilos] = useState([]);
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/admin/sitio').then((r) => { setS(r.sitio); setEstilos(r.estilos); }); }, []);
  if (!s) return <p>Cargando…</p>;

  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  const setRed = (i, k, v) => setS({ ...s, redes: s.redes.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });
  const mover = (i, d) => {
    const r = [...s.redes]; const j = i + d;
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]]; setS({ ...s, redes: r });
  };

  async function guardar(e) {
    e.preventDefault();
    try {
      const r = await api('/admin/sitio', { metodo: 'PUT', cuerpo: s });
      setS(r.sitio);
      await Promise.all(estilos.map((x) => api(`/admin/estilos/${x.slug}`, { metodo: 'PATCH', cuerpo: { nombre: x.nombre, bajada: x.bajada, descripcion: x.descripcion, activo: x.activo } })));
      setMsg('Guardado. Ya se ve en la tienda.');
    } catch (er) { setMsg(er.message); }
  }

  return (
    <form onSubmit={guardar}>
      <header className="panel-cabeza"><h1>Página y redes</h1><button className="boton boton-tinta">Guardar cambios</button></header>
      <p className="nota" role="status">{msg}</p>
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
        {s.redes.map((r, i) => (
          <div key={i} className="fila-red">
            <input value={r.red} onChange={(e) => setRed(i, 'red', e.target.value)} aria-label="Red" />
            <input value={r.usuario} onChange={(e) => setRed(i, 'usuario', e.target.value)} aria-label="Usuario" />
            <input value={r.url} onChange={(e) => setRed(i, 'url', e.target.value)} placeholder="https://instagram.com/…" aria-label="Enlace" />
            <label className="casilla-chica"><input type="checkbox" checked={r.visible} onChange={(e) => setRed(i, 'visible', e.target.checked)} /> Visible</label>
            <button type="button" className="boton-texto" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
            <button type="button" className="boton-texto" onClick={() => mover(i, 1)} aria-label="Bajar">↓</button>
            <button type="button" className="boton-texto" onClick={() => setS({ ...s, redes: s.redes.filter((_, j) => j !== i) })}>Quitar</button>
          </div>
        ))}
        <button type="button" className="boton boton-borde" onClick={() => setS({ ...s, redes: [...s.redes, { red: '', usuario: '', url: '', visible: true }] })}>+ Agregar red</button>
      </section>
      <section className="tarjeta-panel formulario">
        <h2>Percheros (estilos)</h2>
        {estilos.map((x, i) => (
          <div key={x.slug} className="fila-estilo" style={{ '--c': x.color }}>
            <input value={x.nombre} onChange={(e) => setEstilos(estilos.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)))} aria-label="Nombre" />
            <input value={x.bajada} onChange={(e) => setEstilos(estilos.map((y, j) => (j === i ? { ...y, bajada: e.target.value } : y)))} aria-label="Bajada" />
            <label className="casilla-chica"><input type="checkbox" checked={x.activo} onChange={(e) => setEstilos(estilos.map((y, j) => (j === i ? { ...y, activo: e.target.checked } : y)))} /> Activo</label>
          </div>
        ))}
      </section>
    </form>
  );
}
