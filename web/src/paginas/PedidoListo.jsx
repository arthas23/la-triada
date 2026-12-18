import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { bs } from '../api.js';
import { Mascota } from '../marca.jsx';

export default function PedidoListo() {
  const { codigo } = useParams();
  const pedido = JSON.parse(sessionStorage.getItem(`lt_pedido_${codigo}`) || 'null');
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (!pedido) {
    return (
      <section className="vacio-pagina">
        <Mascota gesto="guino" size={130} />
        <h1>Pedido {codigo}</h1>
        <p>Si ya escribiste por WhatsApp, te respondemos ahí. Si no, vuelve a la tienda y arma tu bolsa de nuevo.</p>
        <Link className="boton boton-tinta" to="/tienda">Volver a la tienda</Link>
      </section>
    );
  }
  const resta = Math.max(0, new Date(pedido.reserva_expira).getTime() - ahora);
  const min = Math.floor(resta / 60000), seg = Math.floor((resta % 60000) / 1000);

  return (
    <section className="pedido-listo">
      <Mascota gesto="feliz" saluda size={150} />
      <p className="sobretitulo">Pedido {pedido.codigo}</p>
      <h1>¡Te lo guardamos!</h1>
      <p className="pedido-reloj" aria-live="off">
        {resta > 0
          ? <>Tus prendas están reservadas por <b>{min}:{String(seg).padStart(2, '0')}</b> minutos.</>
          : 'El tiempo de reserva terminó. Escríbenos igual y vemos si siguen disponibles.'}
      </p>
      <p>Falta un paso: envía el mensaje que ya dejamos escrito en WhatsApp.</p>
      <a className="boton boton-whatsapp grande" href={pedido.whatsapp_url} target="_blank" rel="noopener noreferrer">Enviar mensaje por WhatsApp</a>
      <ul className="pedido-items">
        {pedido.items.map((i) => (
          <li key={i.sku}><img src={i.imagen} alt="" width="48" height="60" /> <span>{i.titulo}{i.talla ? ` (${i.talla})` : ''}</span> <b>{bs(i.precio)}</b></li>
        ))}
        <li className="pedido-total"><span>Total</span><b>{bs(pedido.total)}</b></li>
      </ul>
      <Link className="boton-texto" to="/tienda">Seguir mirando el perchero</Link>
    </section>
  );
}
