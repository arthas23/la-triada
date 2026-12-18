import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, bs } from '../api.js';

const fecha = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' });

export default function Resumen() {
  const [r, setR] = useState(null);
  const [semanas, setSemanas] = useState(8);
  useEffect(() => { api(`/admin/resumen?semanas=${semanas}`).then(setR); }, [semanas]);
  if (!r) return <p>Cargando…</p>;
  const max = Math.max(...r.serie.map((x) => x.ventas), 1);
  const st = r.stock;
  return (
    <>
      <header className="panel-cabeza">
        <h1>Resumen</h1>
        <label className="selector">Período
          <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))}>
            <option value={4}>Últimas 4 semanas</option><option value={8}>Últimas 8 semanas</option><option value={12}>Últimas 12 semanas</option>
          </select>
        </label>
      </header>
      <div className="kpis">
        <div className="kpi"><span>Ventas del período</span><b>{bs(r.kpi.ventas_totales)}</b><small>Pedidos pagados o entregados</small></div>
        <div className="kpi"><span>Promedio por semana</span><b>{bs(r.kpi.promedio_periodo.valor)}</b><small>{r.kpi.promedio_periodo.periodos} semanas incluidas</small></div>
        <div className="kpi"><span>Mejor semana</span><b>{bs(r.kpi.mejor_periodo.ventas)}</b><small>{r.kpi.mejor_periodo.ventas ? `Semana del ${fecha(r.kpi.mejor_periodo.semana)} · ${r.kpi.mejor_periodo.participacion}% del total` : 'Todavía sin ventas'}</small></div>
      </div>
      <section className="tarjeta-panel">
        <h2>Ventas por semana</h2>
        <div className="barras-caja">
        {!r.serie.some((x) => x.ventas) && <p className="barras-vacio">Aún no hay ventas en este período</p>}
        <div className="barras" role="img" aria-label={`Ventas semanales: ${r.serie.map((x) => `${fecha(x.semana)} ${bs(x.ventas)}`).join(', ')}`}>
          {r.serie.map((x) => (
            <div key={x.semana} className="barra">
              <span className="barra-valor">{x.ventas ? bs(x.ventas) : ''}</span>
              <span className="barra-relleno" style={{ height: `${(x.ventas / max) * 100}%` }} />
              <span className="barra-fecha">{fecha(x.semana)}</span>
            </div>
          ))}
        </div>
        </div>
      </section>
      <div className="dos-columnas">
        <section className="tarjeta-panel">
          <h2>Inventario</h2>
          <ul className="lista-datos">
            <li><span>Disponibles</span><b>{st.disponible?.n || 0}</b><small>{bs(st.disponible?.valor)}</small></li>
            <li><span>Reservadas</span><b>{st.reservada?.n || 0}</b><small>{bs(st.reservada?.valor)}</small></li>
            <li><span>Vendidas</span><b>{st.vendida?.n || 0}</b><small>{bs(st.vendida?.valor)}</small></li>
          </ul>
        </section>
        <section className="tarjeta-panel">
          <h2>Pedidos por atender</h2>
          {!r.pendientes.length ? <p className="nota">No hay pedidos pendientes.</p> : (
            <ul className="lista-datos">
              {r.pendientes.map((p) => (
                <li key={p.codigo_orden}><span>{p.codigo_orden}</span><b>{bs(p.total)}</b><small className={`estado estado-${p.estado_flujo}`}>{p.estado_flujo}</small></li>
              ))}
            </ul>
          )}
          <Link className="enlace-flecha" to="/panel/pedidos">Ver pedidos →</Link>
        </section>
      </div>
    </>
  );
}
