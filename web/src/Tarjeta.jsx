import { Link } from 'react-router';
import { bs, evento } from './api.js';
import Colgado from './Colgado.jsx';

/** Tarjeta de prenda: cuelga de un ganchito y se mece al pasar el mouse. */
export default function Tarjeta({ p, posicion, lista, vendida = false }) {
  const img = p.imagenes?.colgada_sm;
  const colgada = Boolean(p.imagenes?.colgada);
  const contenido = (
    <>
      <span className={`tarjeta-foto ${colgada ? '' : 'foto-plana'}`} style={{ '--fondo': p.color_fondo || '#EFE6DA' }}>
        {colgada
          ? <Colgado p={p} alt={p.titulo} sizes="(max-width: 700px) 45vw, 260px" />
          : <img src={img} alt={p.titulo} loading="lazy" decoding="async" />}
        {p.estado_stock === 'reservada' && <span className="sello">Reservada</span>}
        {vendida && <span className="sello sello-vendida">Vendida</span>}
      </span>
      <span className="tarjeta-info">
        <span className="tarjeta-titulo">{p.titulo}</span>
        <span className="tarjeta-meta">{p.marca} · {p.talla_etiqueta ? `Talla ${p.talla_etiqueta}` : 'Talla a consultar'}</span>
        <span className="tarjeta-precio">{vendida ? 'Ya se fue' : bs(p.precio)}</span>
      </span>
    </>
  );
  if (vendida) return <div className="tarjeta vendida">{contenido}</div>;
  return (
    <Link
      to={`/prenda/${p.slug}`}
      className="tarjeta"
      onClick={() => evento('select_item', { id: p._id, lista, posicion })}
    >{contenido}</Link>
  );
}
