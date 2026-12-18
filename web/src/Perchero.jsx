import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { bs, evento } from './api.js';
import { useBolsa } from './bolsa-estado.jsx';
import Colgado from './Colgado.jsx';

const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Balanceo amortiguado desde el gancho: solo transform, barato en celulares. */
function balancear(el, dir = 1, fuerza = 1) {
  if (!el || reducido()) return;
  const a = 7 * fuerza * dir;
  el.animate(
    [
      { transform: 'rotate(0deg)' },
      { transform: `rotate(${a}deg)` },
      { transform: `rotate(${-a * 0.6}deg)` },
      { transform: `rotate(${a * 0.32}deg)` },
      { transform: `rotate(${-a * 0.14}deg)` },
      { transform: 'rotate(0deg)' },
    ],
    { duration: 1500 + Math.random() * 300, easing: 'ease-out' },
  );
}

/**
 * Perchero: las prendas cuelgan de un riel; la elegida queda al centro.
 * Se navega con flechas, teclado, arrastre o tocando una prenda.
 */
export default function Perchero({ productos, onCambio, etiqueta = 'Perchero de prendas' }) {
  const [i, setI] = useState(0);
  const [arrastre, setArrastre] = useState(0);
  const pista = useRef(null);
  const perchas = useRef([]);
  const toque = useRef(null);
  const { agregar, tiene } = useBolsa();
  const total = productos.length;
  // si la lista se achica (otro filtro), el índice viejo puede quedar fuera hasta que se reinicie
  const pos = Math.min(i, Math.max(total - 1, 0));
  const actual = productos[pos];

  const firma = productos.map((p) => p._id).join(',');
  useEffect(() => { setI(0); }, [firma]);
  useEffect(() => { if (actual) onCambio?.(actual); }, [actual, onCambio]);

  const ir = useCallback((n) => {
    if (!total) return;
    const destino = (n + total) % total;
    const dir = destino > pos || (pos === total - 1 && destino === 0) ? -1 : 1;
    perchas.current.forEach((el, k) => {
      if (el && Math.abs(k - destino) <= 3) balancear(el, dir, k === destino ? 0.7 : 1);
    });
    setI(destino);
  }, [pos, total]);

  const tecla = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(pos + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(pos - 1); }
  };

  // arrastre con dedo o mouse
  const bajar = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    toque.current = { x: e.clientX, t: Date.now(), movio: false };
  };
  const mover = (e) => {
    if (!toque.current) return;
    const dx = e.clientX - toque.current.x;
    if (Math.abs(dx) > 6) toque.current.movio = true;
    setArrastre(dx);
  };
  const soltar = () => {
    if (!toque.current) return;
    const dx = arrastre;
    // el mismo paso que usa el CSS (--paso), en px o en vw
    const v = getComputedStyle(pista.current).getPropertyValue('--paso').trim();
    const paso = v.endsWith('vw') ? (parseFloat(v) * window.innerWidth) / 100 : parseFloat(v) || 300;
    const saltos = Math.round(-dx / (paso * 0.7));
    setArrastre(0);
    if (saltos) ir(pos + saltos);
    setTimeout(() => { toque.current = null; }, 0);
  };

  if (!total) return null;

  return (
    <section
      className="perchero"
      aria-roledescription="carrusel"
      aria-label={etiqueta}
      onKeyDown={tecla}
    >
      <div className="riel" aria-hidden="true"><span className="riel-tapa izq" /><span className="riel-tapa der" /></div>
      <div
        className="pista"
        ref={pista}
        style={{ '--i': pos, '--drag': `${arrastre}px` }}
        data-arrastrando={arrastre !== 0 || undefined}
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onPointerLeave={soltar}
      >
        {productos.map((p, k) => {
          // perchero circular: la distancia más corta, a la izquierda o a la derecha
          let d = k - pos;
          if (total > 6) d = ((d + Math.floor(total / 2)) % total + total) % total - Math.floor(total / 2);
          const cerca = Math.abs(d) <= 4;
          return (
            <div
              key={p._id}
              className={`percha ${d === 0 ? 'activa' : ''}`}
              style={{
                '--d': d,
                '--ad': Math.min(Math.abs(d), 3),
                '--lado': d > 0 ? 1 : 0,
                // ritmo propio del vaivén (estable por prenda)
                '--vaiven-t': `${3.6 + (k % 5) * 0.35}s`,
                '--vaiven-d': `${-(k % 7) * 0.6}s`,
                visibility: cerca ? undefined : 'hidden',
              }}
              aria-hidden={d !== 0}
            >
              <button
                type="button"
                className="percha-boton"
                tabIndex={d === 0 ? 0 : -1}
                aria-label={d === 0 ? `${p.titulo}, ${bs(p.precio)}` : `Ver ${p.titulo}`}
                onClick={() => {
                  if (toque.current?.movio) return;
                  if (d !== 0) ir(k);
                  else balancear(perchas.current[k], 1, 0.6);
                }}
                onMouseEnter={() => d !== 0 && balancear(perchas.current[k], d > 0 ? -1 : 1, 0.35)}
              >
                {cerca ? (
                  <Colgado
                    p={p}
                    escala
                    ref={(el) => { perchas.current[k] = el; }}
                    alt={d === 0 ? p.titulo : ''}
                    carga={Math.abs(d) <= 2 ? 'eager' : 'lazy'}
                    sizes="(max-width: 700px) 70vw, 380px"
                  />
                ) : <span className="percha-vacia" />}
                {p.estado_stock === 'reservada' && <span className="sello">Reservada</span>}
              </button>
            </div>
          );
        })}
      </div>

      <button type="button" className="flecha izq" onClick={() => ir(pos - 1)} aria-label="Prenda anterior">‹</button>
      <button type="button" className="flecha der" onClick={() => ir(pos + 1)} aria-label="Prenda siguiente">›</button>

      <div className="etiqueta-precio" aria-live="polite">
        <div className="etiqueta-hilo" aria-hidden="true" />
        <p className="etiqueta-marca">{p_marca(actual)}</p>
        <h2 className="etiqueta-titulo">{actual.titulo}</h2>
        <p className="etiqueta-datos">
          <span>{actual.talla_etiqueta ? `Talla ${actual.talla_etiqueta}` : 'Talla a consultar'}</span>
          <span className="etiqueta-precio-num">{bs(actual.precio)}</span>
        </p>
        <div className="etiqueta-acciones">
          <Link
            className="boton boton-borde"
            to={`/prenda/${actual.slug}`}
            onClick={() => evento('select_item', { id: actual._id, lista: etiqueta, posicion: pos })}
          >Ver detalles</Link>
          <button
            type="button"
            className="boton boton-tinta"
            disabled={actual.estado_stock !== 'disponible' || tiene(actual._id)}
            onClick={() => agregar(actual)}
          >
            {tiene(actual._id) ? 'Ya está en tu bolsa' : actual.estado_stock === 'disponible' ? 'Llevar a la bolsa' : 'Reservada'}
          </button>
        </div>
        <p className="etiqueta-contador">{String(pos + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</p>
      </div>
    </section>
  );
}

const p_marca = (p) => (p.marca === 'Ropa americana' ? 'Ropa americana' : p.marca);
