/**
 * Una prenda colgada de un riel. El punto (0, 0) del recuadro es donde toca el riel:
 * de ahí cuelga la prenda y desde ahí se balancea.
 *
 * Según la foto (`imagenes.colgado.tipo`, calculado por tools/ganchos.py):
 * - gancho: la foto trae su gancho; la punta del gancho va al riel.
 * - barra:  la foto trae la percha sin gancho (o es una prenda de arriba sin percha);
 *           se dibuja el gancho y su cuello baja hasta la cima de la percha o del cuello.
 * - sin:    shorts, faldas y tops de tiras; se dibuja una percha con dos pinzas que
 *           muerden el borde de arriba.
 *
 * El recuadro es un contenedor CSS (`container-type: size`): la prenda y la percha se
 * escalan con él, sea el perchero grande, una tarjeta o la ficha.
 */
/**
 * Ancho real aproximado de cada tipo de prenda en la foto (cm, con mangas y percha).
 * En el perchero todas comparten la misma escala, como en una tienda: un abrigo se ve
 * más grande que un crop top.
 */
const ANCHO_CM = {
  abrigo: 66, chaqueta: 62, saco: 60, chompa: 60, camisa: 58, polera: 54, blusa: 50,
  chaleco: 46, enterizo: 46, vestido: 44, short: 44, falda: 42, calza: 40, body: 38, top: 38,
};
// una percha de plástico mide unos 42 cm: si la foto la trae, la prenda no se ve más angosta
const PERCHA_CM = 42;

export default function Colgado({ p, ref, grande = false, alt = '', carga = 'lazy', sizes, escala = false }) {
  const img = p.imagenes || {};
  const c = img.colgado || { tipo: 'gancho', ax: 0.5, ay: 0 };
  const ar = (img.ancho && img.alto) ? img.ancho / img.alto : 0.8;
  const estilo = {
    '--ar': ar,
    '--ax': c.ax,
    '--ay': c.ay,
    ...(c.tipo === 'sin' ? { '--c0': c.c0, '--c1': c.c1 } : {}),
  };
  if (escala) {
    const cm = ANCHO_CM[p.tipo] || 50;
    estilo['--cm'] = c.tipo === 'sin' ? cm : Math.max(cm, PERCHA_CM);
  }
  return (
    <span className="colgado" data-tipo={c.tipo} data-escala={escala || undefined} style={estilo}>
      <span className="colgado-mueve" ref={ref}>
        {c.tipo !== 'gancho' && <Gancho />}
        {c.tipo === 'sin' && (
          <>
            <span className="colgado-barra" />
            <span className="colgado-pinza" style={{ '--cx': c.c0, '--cy': c.cy0 }} />
            <span className="colgado-pinza" style={{ '--cx': c.c1, '--cy': c.cy1 }} />
          </>
        )}
        {c.brazos && <Brazos c={c} ar={ar} />}
        <img
          src={grande ? img.colgada : img.colgada_sm}
          srcSet={`${img.colgada_sm} 420w, ${img.colgada} 900w`}
          sizes={grande ? '(max-width: 900px) 90vw, 560px' : sizes}
          fetchPriority={grande ? 'high' : undefined}
          width={img.ancho}
          height={img.alto}
          alt={alt}
          draggable="false"
          loading={carga}
          decoding="async"
        />
      </span>
    </span>
  );
}

/** Prolonga los brazos de una percha que la foto cortó, hasta la cima donde nace el gancho. */
function Brazos({ c, ar }) {
  const W = 1000, H = 1000 / ar;
  const [x0, y0, x1, y1] = c.brazos;
  return (
    <svg className="colgado-capa" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <polyline
        points={`${x0 * W},${y0 * H} ${c.ax * W},${c.ay * H} ${x1 * W},${y1 * H}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={c.grosor * W}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Gancho de plástico negro (como los de las fotos): el riel pasa por dentro de la curva. */
function Gancho() {
  return (
    <svg className="colgado-gancho" viewBox="0 0 40 46" aria-hidden="true" focusable="false">
      <path
        d="M20 46 V29 C20 24.5 30 22.5 30 13 C30 5.5 25.5 1.7 20 1.7 C14.5 1.7 10 5.5 10 11 C10 14 11.5 16 13.5 16.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* brillo del plástico, del lado de la luz */}
      <path
        d="M27.6 9.5 C26.6 5.8 23.6 3.6 20 3.6"
        fill="none"
        stroke="#ffffff"
        strokeOpacity=".35"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
