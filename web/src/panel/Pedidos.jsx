import { useEffect, useState } from 'react';
import { api, bs } from '../api.js';

const ESTADOS = ['pendiente', 'confirmado', 'pagado', 'entregado', 'cancelado'];
const ETIQUETA = { pendiente: 'Pendientes', confirmado: 'Confirmados', pagado: 'Pagados', entregado: 'Entregados', cancelado: 'Cancelados' };
const VACIO = { '': 'No hay pedidos todavía.', pendiente: 'No hay pedidos pendientes.', confirmado: 'No hay pedidos confirmados.', pagado: 'No hay pedidos pagados.', entregado: 'No hay pedidos entregados.', cancelado: 'No hay pedidos cancelados.' };
const SIGUIENTE = {
  pendiente: [['confirmado', 'Confirmar'], ['cancelado', 'Cancelar']],
  confirmado: [['pagado', 'Marcar pagado'], ['cancelado', 'Cancelar']],
  pagado: [['entregado', 'Marcar entregado']],
  entregado: [], cancelado: [],
};

export default function Pedidos() {
  const [estado, setEstado] = useState('');
  const [lista, setLista] = useState(null);
  const [ahora, setAhora] = useState(Date.now());
  const [error, setError] = useState('');
  const cargar = () => api(`/admin/pedidos${estado ? `?estado=${estado}` : ''}`).then((r) => setLista(r.pedidos));
  useEffect(() => { cargar(); }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => { setAhora(Date.now()); }, 15000); return () => clearInterval(t); }, []);

  async function cambiar(p, nuevo) {
    if (nuevo === 'cancelado' && !confirm(`¿Cancelar ${p.codigo_orden}? Sus prendas vuelven a estar disponibles.`)) return;
    setError('');
    try { await api(`/admin/pedidos/${p.codigo_orden}`, { metodo: 'PATCH', cuerpo: { estado: nuevo } }); cargar(); }
    catch (er) { setError(er.message); }
  }
  async function extender(p) {
    try { await api(`/admin/pedidos/${p.codigo_orden}/extender`, { metodo: 'POST', cuerpo: { minutos: 60 } }); cargar(); }
    catch (er) { setError(er.message); }
  }

  return (
    <>
      <header className="panel-cabeza"><h1>Pedidos</h1></header>
      <div className="pestanas" role="group" aria-label="Filtrar por estado">
        <button type="button" aria-pressed={!estado} onClick={() => setEstado('')}>Todos</button>
        {ESTADOS.map((e) => <button key={e} type="button" aria-pressed={estado === e} onClick={() => setEstado(e)}>{ETIQUETA[e]}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!lista ? <p>Cargando…</p> : !lista.length ? <p className="nota">{VACIO[estado]}</p> : (
        <div className="pedidos">
          {lista.map((p) => {
            const resta = p.reserva_expira ? Math.round((new Date(p.reserva_expira) - ahora) / 60000) : null;
            const tel = p.cliente?.telefono;
            return (
              <article key={p._id} className="pedido">
                <header>
                  <div><h2>{p.codigo_orden}</h2><small>{new Date(p.createdAt).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
                  <span className={`estado estado-${p.estado_flujo}`}>{p.estado_flujo}</span>
                </header>
                <p className="pedido-cliente">
                  <b>{p.cliente?.nombre}</b>
                  {tel && <a href={`https://wa.me/${tel}`} target="_blank" rel="noopener noreferrer">+{tel}</a>}
                </p>
                <ul>
                  {p.items.map((i) => <li key={i.sku}><img src={i.imagen} alt="" width="36" height="44" /><span>{i.titulo}{i.talla ? ` (${i.talla})` : ''}</span><b>{bs(i.precio)}</b></li>)}
                </ul>
                <p className="pedido-total-panel"><span>Total</span><b>{bs(p.total)}</b></p>
                {p.estado_flujo === 'pendiente' && resta !== null && (
                  <p className={`reserva ${resta < 10 ? 'urgente' : ''}`}>
                    {resta > 0 ? `Reserva vence en ${resta} min` : 'Reserva vencida: se cancelará en el próximo minuto'}
                    <button type="button" className="boton-texto" onClick={() => extender(p)}>+60 min</button>
                  </p>
                )}
                {p.origen_utm && <p className="nota">Origen: {Object.values(p.origen_utm).join(' · ')}</p>}
                <div className="pedido-acciones">
                  {SIGUIENTE[p.estado_flujo].map(([e, txt]) => (
                    <button key={e} type="button" className={`boton ${e === 'cancelado' ? 'boton-borde' : 'boton-tinta'}`} onClick={() => cambiar(p, e)}>{txt}</button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
