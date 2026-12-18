import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, bs, evento, leerUtm } from './api.js';
import { useBolsa } from './bolsa-estado.jsx';
import { Mascota } from './marca.jsx';

/** Bolsa lateral: revisar prendas, dejar nombre y WhatsApp, y pedir. */
export default function Bolsa() {
  const { items, abierta, setAbierta, quitar, vaciar, verificar, total, aviso, setAviso } = useBolsa();
  const [paso, setPaso] = useState('lista'); // lista | datos
  const [form, setForm] = useState({ nombre: '', telefono: '', consentimiento: false });
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const clave = useRef(null);
  const panel = useRef(null);
  const previo = useRef(null);
  const nav = useNavigate();

  // abrir: verificar disponibilidad, atrapar foco; cerrar: devolver foco
  useEffect(() => {
    if (abierta) {
      previo.current = document.activeElement;
      verificar().catch(() => {});
      setTimeout(() => panel.current?.querySelector('button, input, a')?.focus(), 50);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      previo.current?.focus?.();
      setPaso('lista');
    }
  }, [abierta, verificar]);

  const tecla = (e) => {
    if (e.key === 'Escape') setAbierta(false);
    if (e.key === 'Tab') {
      const f = [...panel.current.querySelectorAll('button:not([disabled]), input, a[href]')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };

  async function pedir(e) {
    e.preventDefault();
    const err = {};
    if (form.nombre.trim().length < 2) err.nombre = 'Escribe tu nombre.';
    if (form.telefono.replace(/\D/g, '').length < 8) err.telefono = 'Tu número de WhatsApp, 8 dígitos.';
    if (!form.consentimiento) err.consentimiento = 'Marca la casilla para continuar.';
    setErrores(err);
    if (Object.keys(err).length) return;

    setEnviando(true);
    setAviso(null);
    // una sola clave por intento: si se repite el clic, no se duplica el pedido
    clave.current ||= crypto.randomUUID();
    const ventana = window.open('', '_blank'); // se abre ya, con el clic, para que no la bloqueen
    try {
      const perdidas = await verificar();
      if (perdidas.length) { ventana?.close(); setPaso('lista'); return; }
      evento('begin_checkout', { total, prendas: items.length });
      const r = await api('/pedidos', {
        metodo: 'POST',
        headers: { 'Idempotency-Key': clave.current },
        cuerpo: { ...form, ids: items.map((x) => x._id), utm: leerUtm() },
      });
      sessionStorage.setItem(`lt_pedido_${r.codigo}`, JSON.stringify(r));
      if (ventana) ventana.location.href = r.whatsapp_url;
      clave.current = null;
      vaciar();
      setAbierta(false);
      nav(`/pedido/${r.codigo}`);
    } catch (er) {
      ventana?.close();
      if (er.codigo === 'NO_DISPONIBLE') {
        const ids = new Set(er.detalles?.ids || []);
        const perdidas = items.filter((x) => ids.has(x._id));
        perdidas.forEach((x) => quitar(x._id));
        clave.current = null;
        setPaso('lista');
        setAviso({ tipo: 'perdida', texto: `Alguien se adelantó: ${perdidas.map((x) => x.titulo).join(', ')} ya no está. Puedes seguir con lo demás.` });
      } else if (er.detalles) {
        setErrores(er.detalles);
      } else {
        setAviso({ tipo: 'error', texto: er.message });
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={`bolsa-capa ${abierta ? 'visible' : ''}`} onClick={() => setAbierta(false)} aria-hidden={!abierta}>
      <aside
        className="bolsa" ref={panel} role="dialog" aria-modal="true" aria-labelledby="bolsa-titulo"
        onClick={(e) => e.stopPropagation()} onKeyDown={tecla} inert={!abierta || undefined}
      >
        <header className="bolsa-cabeza">
          <h2 id="bolsa-titulo">{paso === 'lista' ? 'Tu bolsa' : 'Último paso'}</h2>
          <button type="button" className="cerrar" onClick={() => setAbierta(false)} aria-label="Cerrar bolsa">×</button>
        </header>

        <div aria-live="polite">
          {aviso && (
            <div className={`aviso aviso-${aviso.tipo}`}>
              <Mascota gesto="sorpresa" size={46} />
              <p>{aviso.texto}</p>
            </div>
          )}
        </div>

        {!items.length ? (
          <div className="bolsa-vacia">
            <Mascota gesto="dormido" size={120} />
            <p>Tu bolsa está vacía.<br />Bochi se aburre así.</p>
            <Link className="boton boton-tinta" to="/tienda" onClick={() => setAbierta(false)}>Ver el perchero</Link>
          </div>
        ) : paso === 'lista' ? (
          <>
            <ul className="bolsa-lista">
              {items.map((x) => (
                <li key={x._id}>
                  <span className="bolsa-mini" style={{ background: x.color_fondo }}>
                    <img src={x.imagenes?.colgada_sm} alt="" width="60" height="74" />
                  </span>
                  <div>
                    <Link to={`/prenda/${x.slug}`} onClick={() => setAbierta(false)}>{x.titulo}</Link>
                    <small>{x.talla_etiqueta ? `Talla ${x.talla_etiqueta}` : 'Talla a consultar'}</small>
                  </div>
                  <b>{bs(x.precio)}</b>
                  <button type="button" className="quitar" onClick={() => quitar(x._id)} aria-label={`Quitar ${x.titulo}`}>Quitar</button>
                </li>
              ))}
            </ul>
            <div className="bolsa-pie">
              <p className="bolsa-total"><span>Total</span><b>{bs(total)}</b></p>
              <p className="nota">Son piezas únicas. Al pedir, te las guardamos 30 minutos mientras coordinamos por WhatsApp.</p>
              <button type="button" className="boton boton-tinta ancho" onClick={() => setPaso('datos')}>Continuar</button>
            </div>
          </>
        ) : (
          <form className="bolsa-form" onSubmit={pedir} noValidate>
            <p className="nota">Solo dos datos. No necesitas crear cuenta.</p>
            <label>
              Tu nombre
              <input
                autoComplete="given-name" value={form.nombre} maxLength={80}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                aria-invalid={!!errores.nombre} aria-describedby="e-nombre"
              />
              <span id="e-nombre" className="error">{errores.nombre}</span>
            </label>
            <label>
              Tu WhatsApp
              <span className="campo-prefijo"><span>+591</span>
                <input
                  inputMode="tel" autoComplete="tel-national" placeholder="7XXXXXXX" value={form.telefono} maxLength={15}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  aria-invalid={!!errores.telefono} aria-describedby="e-tel"
                />
              </span>
              <span id="e-tel" className="error">{errores.telefono}</span>
            </label>
            <label className="casilla">
              <input
                type="checkbox" checked={form.consentimiento}
                onChange={(e) => setForm({ ...form, consentimiento: e.target.checked })}
                aria-describedby="e-cons"
              />
              <span>Acepto que LA TRIADA guarde mi nombre y número solo para coordinar este pedido. <Link to="/privacidad" onClick={() => setAbierta(false)}>Aviso de privacidad</Link></span>
            </label>
            <span id="e-cons" className="error">{errores.consentimiento}</span>
            <p className="bolsa-total"><span>{items.length} {items.length === 1 ? 'prenda' : 'prendas'}</span><b>{bs(total)}</b></p>
            <button type="submit" className="boton boton-whatsapp ancho" disabled={enviando}>
              {enviando ? 'Guardando tu pedido…' : 'Pedir por WhatsApp'}
            </button>
            <button type="button" className="boton-texto" onClick={() => setPaso('lista')}>← Volver a la bolsa</button>
          </form>
        )}
      </aside>
    </div>
  );
}
