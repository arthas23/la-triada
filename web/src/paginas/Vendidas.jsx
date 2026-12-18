import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { Mascota } from '../marca.jsx';
import Tarjeta from '../Tarjeta.jsx';

export default function Vendidas() {
  const [lista, setLista] = useState(null);
  useEffect(() => { api('/archivo').then((r) => setLista(r.productos)); }, []);
  return (
    <div className="tienda">
      <header className="tienda-cabeza">
        <h1>Ya se fueron</h1>
        <p>Prendas que ya encontraron casa. Las dejamos aquí para que veas qué tipo de ropa llega a LA TRIADA.</p>
      </header>
      {lista === null ? null : !lista.length ? (
        <div className="vacio">
          <Mascota gesto="guino" size={110} />
          <p>Todavía no se fue ninguna. <Link to="/tienda">Sé la primera persona en estrenar</Link>.</p>
        </div>
      ) : (
        <div className="rejilla">{lista.map((p) => <Tarjeta key={p._id} p={p} vendida />)}</div>
      )}
    </div>
  );
}
