import { useEffect, useMemo, useState } from 'react';
import { api, bs } from '../api.js';

const PUB = { publicada: 'Publicada', borrador: 'Borrador', programada: 'Programada', archivada: 'Retirada' };
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fechaLocal = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export default function Inventario({ usuario }) {
  const [lista, setLista] = useState(null);
  const [tax, setTax] = useState({ estilos: [], tipos: [] });
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState('');
  const [editando, setEditando] = useState(null);
  const admin = usuario.rol === 'admin';

  const cargar = () => api('/admin/productos').then((r) => setLista(r.productos));
  useEffect(() => { cargar(); api('/sitio').then((r) => setTax({ estilos: r.estilos, tipos: r.tipos })); }, []);

  const visibles = useMemo(() => (lista || []).filter((p) =>
    (!q || norm(`${p.titulo} ${p.marca} ${p.sku}`).includes(norm(q))) &&
    (!filtro || p.estado_stock === filtro || p.estado_publicacion === filtro)), [lista, q, filtro]);

  async function guardarRapido(p, cambios) {
    const r = await api(`/admin/productos/${p._id}`, { metodo: 'PATCH', cuerpo: cambios });
    setLista((xs) => xs.map((x) => (x._id === p._id ? r.producto : x)));
  }

  async function nueva() {
    const r = await api('/admin/productos', { metodo: 'POST', cuerpo: { titulo: 'Prenda nueva' } });
    setLista((xs) => [r.producto, ...xs]);
    setEditando(r.producto);
  }

  return (
    <>
      <header className="panel-cabeza">
        <h1>Inventario</h1>
        <button type="button" className="boton boton-tinta" onClick={nueva}>+ Nueva prenda</button>
      </header>
      <div className="panel-barra">
        <input type="search" placeholder="Buscar por nombre, marca o código" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en inventario" />
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por estado">
          <option value="">Todas ({lista?.length || 0})</option>
          <option value="disponible">Disponibles</option><option value="reservada">Reservadas</option><option value="vendida">Vendidas</option>
          <option value="borrador">Borradores</option><option value="programada">Programadas</option><option value="archivada">Retiradas</option>
        </select>
      </div>
      {!lista ? <p>Cargando…</p> : (
        <div className="tabla-envoltura">
          <table className="tabla">
            <thead><tr><th>Prenda</th><th>Perchero</th><th>Talla</th><th>Precio (Bs)</th><th>Publicación</th><th>Stock</th><th>Vitrina</th><th /></tr></thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p._id}>
                  <td>
                    <div className="celda-prenda">
                      <span style={{ background: p.color_fondo }}><img src={p.imagenes?.colgada_sm} alt="" loading="lazy" /></span>
                      <div><b>{p.titulo}</b><small>{p.sku} · {p.marca}</small></div>
                    </div>
                  </td>
                  <td>{tax.estilos.find((e) => e.slug === p.estilo)?.nombre || p.estilo}</td>
                  <td>{p.talla_etiqueta || '—'}</td>
                  <td>
                    <input
                      className="precio-rapido" type="number" min="0" defaultValue={p.precio} aria-label={`Precio de ${p.titulo}`}
                      onBlur={(e) => Number(e.target.value) !== p.precio && guardarRapido(p, { precio: e.target.value })}
                    />
                  </td>
                  <td>
                    <select value={p.estado_publicacion} onChange={(e) => guardarRapido(p, { estado_publicacion: e.target.value })} aria-label={`Publicación de ${p.titulo}`}>
                      {Object.entries(PUB).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td><span className={`estado estado-${p.estado_stock}`}>{p.estado_stock}</span></td>
                  <td>
                    <input
                      type="checkbox" checked={Boolean(p.destacado && new Date(p.destacado.hasta) > new Date())}
                      aria-label={`Mostrar ${p.titulo} en la vitrina`}
                      onChange={(e) => guardarRapido(p, { destacado: e.target.checked ? { desde: new Date(), hasta: new Date(Date.now() + 30 * 864e5) } : null })}
                    />
                  </td>
                  <td><button type="button" className="boton-texto" onClick={() => setEditando(p)}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editando && (
        <Editor
          p={editando} tax={tax} admin={admin}
          onCerrar={() => setEditando(null)}
          onGuardado={(np) => { setLista((xs) => xs.map((x) => (x._id === np._id ? np : x))); setEditando(null); }}
        />
      )}
    </>
  );
}

function Editor({ p, tax, admin, onCerrar, onGuardado }) {
  const [f, setF] = useState({
    titulo: p.titulo, marca: p.marca, descripcion: p.descripcion, precio: p.precio, costo: p.costo ?? '',
    talla_etiqueta: p.talla_etiqueta || '', condicion: p.condicion || '', estilo: p.estilo, tipo: p.tipo,
    estado_publicacion: p.estado_publicacion, publicar_en: fechaLocal(p.publicar_en),
    estado_stock: p.estado_stock === 'vendida' ? 'vendida' : 'disponible',
    medidas: Object.entries(p.medidas_cm || {}).map(([k, v]) => `${k}: ${v}`).join(', '),
  });
  const [imagenes, setImagenes] = useState(p.imagenes);
  const [msg, setMsg] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    const medidas_cm = Object.fromEntries(f.medidas.split(',').map((x) => x.split(':').map((s) => s.trim()))
      .filter(([k, v]) => k && Number(v)).map(([k, v]) => [k, Number(v)]));
    const cuerpo = { ...f, medidas_cm, publicar_en: f.estado_publicacion === 'programada' ? new Date(f.publicar_en).toISOString() : null };
    delete cuerpo.medidas;
    if (!cuerpo.condicion) delete cuerpo.condicion;
    if (f.estado_stock === p.estado_stock || (p.estado_stock === 'reservada' && f.estado_stock === 'disponible')) delete cuerpo.estado_stock;
    if (f.estado_publicacion === 'programada' && !f.publicar_en) { setMsg('Elige fecha y hora para programar.'); return; }
    try {
      const r = await api(`/admin/productos/${p._id}`, { metodo: 'PATCH', cuerpo });
      onGuardado(r.producto);
    } catch (er) { setMsg(er.message); }
  }

  async function subir(e) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setSubiendo(true); setMsg('Recortando la foto… puede tardar unos segundos.');
    const dataUrl = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(archivo); });
    try {
      const r = await api(`/admin/productos/${p._id}/foto`, { metodo: 'POST', cuerpo: { dataUrl } });
      setImagenes({ ...r.imagenes, colgada_sm: `${r.imagenes.colgada_sm}?v=${Date.now()}` });
      setMsg('Foto lista.');
    } catch (er) { setMsg(er.message); } finally { setSubiendo(false); }
  }

  return (
    <div className="modal-capa" role="dialog" aria-modal="true" aria-labelledby="ed-titulo" onKeyDown={(e) => e.key === 'Escape' && onCerrar()}>
      <form className="modal" onSubmit={guardar}>
        <header><h2 id="ed-titulo">Editar prenda</h2><button type="button" className="cerrar" onClick={onCerrar} aria-label="Cerrar">×</button></header>
        <div className="editor">
          <div className="editor-foto" style={{ background: p.color_fondo }}>
            {imagenes?.colgada_sm ? <img src={imagenes.colgada_sm} alt="" /> : <p>Sin foto</p>}
            <label className="boton boton-borde">{subiendo ? 'Subiendo…' : 'Cambiar foto'}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={subir} hidden disabled={subiendo} />
            </label>
            <small>Ideal: ficha con fondo liso (como las de la carpeta). Se recorta sola.</small>
          </div>
          <div className="editor-campos">
            <label className="ancho">Título<input value={f.titulo} onChange={set('titulo')} required /></label>
            <label>Marca<input value={f.marca} onChange={set('marca')} /></label>
            <label>Talla<input value={f.talla_etiqueta} onChange={set('talla_etiqueta')} placeholder="M, S/M, 38…" /></label>
            <label>Precio (Bs)<input type="number" min="0" value={f.precio} onChange={set('precio')} /></label>
            {admin && <label>Costo (Bs) <small>solo lo ves tú</small><input type="number" min="0" value={f.costo} onChange={set('costo')} /></label>}
            <label>Perchero<select value={f.estilo} onChange={set('estilo')}>{tax.estilos.map((e) => <option key={e.slug} value={e.slug}>{e.nombre}</option>)}</select></label>
            <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{tax.tipos.map((t) => <option key={t.slug} value={t.slug}>{t.nombre}</option>)}</select></label>
            <label>Condición (1 a 10)<input type="number" min="1" max="10" value={f.condicion} onChange={set('condicion')} placeholder="Por confirmar" /></label>
            <label>Medidas en cm<input value={f.medidas} onChange={set('medidas')} placeholder="pecho: 50, largo: 64" /></label>
            <label>Publicación
              <select value={f.estado_publicacion} onChange={set('estado_publicacion')}>
                {Object.entries(PUB).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {f.estado_publicacion === 'programada' && (
              <label>Publicar el<input type="datetime-local" value={f.publicar_en} onChange={set('publicar_en')} /></label>
            )}
            <label>Stock
              <select value={f.estado_stock} onChange={set('estado_stock')}>
                <option value="disponible">Disponible</option><option value="vendida">Vendida (venta fuera de la web)</option>
              </select>
            </label>
            <label className="ancho">Descripción<textarea rows="4" value={f.descripcion} onChange={set('descripcion')} /></label>
          </div>
        </div>
        <footer>
          <p className="nota" role="status">{msg}</p>
          <button type="button" className="boton boton-borde" onClick={onCerrar}>Cancelar</button>
          <button className="boton boton-tinta">Guardar</button>
        </footer>
        <p className="nota">Precio actual en la tienda: {bs(p.precio)} · Código {p.sku}</p>
      </form>
    </div>
  );
}
