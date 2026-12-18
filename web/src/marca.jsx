// Identidad de LA TRIADA: símbolo, logotipo y mascota (Bochi, el toborochi).

/** Símbolo: un gancho de ropa que forma un triángulo; tres puntos = la tríada. */
export function Simbolo({ size = 40, tinta = 'currentColor', className = '' }) {
  return (
    <svg className={className} width={size} height={size * 0.8} viewBox="0 0 120 96" aria-hidden="true">
      <path
        d="M60 36 V29 C60 23 67 21 69 14 C71 7 65 2 59 3 C54 4 51 8 52 12"
        fill="none" stroke={tinta} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
      />
      <path
        d="M60 36 L107 72 C111 75 109 80 104 80 H16 C11 80 9 75 13 72 Z"
        fill="none" stroke={tinta} strokeWidth="6" strokeLinejoin="round"
      />
      <circle cx="60" cy="36" r="7.5" fill="#E0457B" />
      <circle cx="18" cy="76" r="7.5" fill="#1F5C43" />
      <circle cx="102" cy="76" r="7.5" fill="#F3B61F" />
    </svg>
  );
}

export function Logo({ compacto = false, className = '' }) {
  return (
    <span className={`logo ${className}`}>
      <Simbolo size={compacto ? 30 : 38} />
      <span className="logo-texto">
        <span className="logo-nombre">LA TRIADA</span>
        {!compacto && <span className="logo-bajada">ropa con historia · scz</span>}
      </span>
    </span>
  );
}

function Flor({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-7" rx="5.5" ry="7.5" fill="#E0457B" transform={`rotate(${a})`} />
      ))}
      <circle r="3.6" fill="#F3B61F" />
    </g>
  );
}

/**
 * Bochi, un toborochi (el árbol panzón de Santa Cruz que florece rosado).
 * gesto: feliz | sorpresa | dormido | guino ; saluda: brazo arriba con su ganchito
 */
export function Mascota({ gesto = 'feliz', saluda = false, size = 160, className = '', titulo }) {
  const ojos = {
    feliz: (
      <>
        <ellipse cx="92" cy="146" rx="9" ry="11" fill="#fff" />
        <ellipse cx="128" cy="146" rx="9" ry="11" fill="#fff" />
        <circle cx="94" cy="148" r="5.5" fill="#1E1B18" />
        <circle cx="130" cy="148" r="5.5" fill="#1E1B18" />
        <circle cx="96" cy="145" r="1.8" fill="#fff" />
        <circle cx="132" cy="145" r="1.8" fill="#fff" />
      </>
    ),
    sorpresa: (
      <>
        <circle cx="92" cy="144" r="12" fill="#fff" />
        <circle cx="128" cy="144" r="12" fill="#fff" />
        <circle cx="92" cy="145" r="5" fill="#1E1B18" />
        <circle cx="128" cy="145" r="5" fill="#1E1B18" />
      </>
    ),
    dormido: (
      <>
        <path d="M83 148 Q92 155 101 148" stroke="#1E1B18" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M119 148 Q128 155 137 148" stroke="#1E1B18" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </>
    ),
    guino: (
      <>
        <ellipse cx="92" cy="146" rx="9" ry="11" fill="#fff" />
        <circle cx="94" cy="148" r="5.5" fill="#1E1B18" />
        <circle cx="96" cy="145" r="1.8" fill="#fff" />
        <path d="M119 148 Q128 141 137 148" stroke="#1E1B18" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </>
    ),
  }[gesto];

  const boca = {
    feliz: <path d="M100 168 Q110 179 120 168" stroke="#1E1B18" strokeWidth="3.5" fill="#B8325E" strokeLinecap="round" />,
    sorpresa: <ellipse cx="110" cy="172" rx="6" ry="8" fill="#B8325E" stroke="#1E1B18" strokeWidth="3" />,
    dormido: <path d="M103 170 Q110 174 117 170" stroke="#1E1B18" strokeWidth="3" fill="none" strokeLinecap="round" />,
    guino: <path d="M100 167 Q112 180 122 166" stroke="#1E1B18" strokeWidth="3.5" fill="#B8325E" strokeLinecap="round" />,
  }[gesto];

  return (
    <svg
      className={`mascota ${saluda ? 'mascota-saluda' : ''} ${className}`}
      width={size} height={size * 1.18} viewBox="0 0 220 260"
      role={titulo ? 'img' : undefined} aria-hidden={titulo ? undefined : true}
    >
      {titulo && <title>{titulo}</title>}
      {/* ramas y flores de tajibo */}
      <g stroke="#6E5440" strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M104 74 C98 58 88 48 76 40" />
        <path d="M110 72 C110 56 112 42 114 28" />
        <path d="M116 74 C124 58 134 50 146 44" />
        <path d="M92 52 C86 48 80 50 74 54" />
      </g>
      <Flor x={74} y={38} s={1.15} />
      <Flor x={114} y={24} s={1.25} />
      <Flor x={148} y={42} s={1.1} />
      <Flor x={70} y={56} s={0.8} />
      <Flor x={132} y={28} s={0.75} />
      {/* tronco panzón */}
      <path
        d="M110 70 C86 70 84 98 80 118 C56 148 50 204 70 232 C86 252 134 252 150 232 C170 204 164 148 140 118 C136 98 134 70 110 70 Z"
        fill="#8DB58A" stroke="#2C4A33" strokeWidth="4" strokeLinejoin="round"
      />
      <path d="M140 118 C164 148 170 204 150 232 C142 242 128 247 116 248 C140 230 150 170 132 112 Z" fill="#79A276" />
      <path d="M86 128 C76 150 72 178 76 200" stroke="#B4D3AE" strokeWidth="6" strokeLinecap="round" fill="none" />
      {/* espinitas */}
      <g fill="#4E7A52">
        <path d="M74 196 l-7 -3 l6 -4 z" /><path d="M148 205 l8 -2 l-6 -5 z" />
        <path d="M84 222 l-6 2 l4 -6 z" /><path d="M141 224 l7 2 l-5 -6 z" />
        <path d="M100 236 l-2 6 l6 -3 z" /><path d="M124 108 l6 -4 l0 6 z" />
      </g>
      {/* pañuelo rosado al cuello */}
      <path d="M86 104 C100 112 120 112 134 104 L130 116 C118 122 102 122 90 116 Z" fill="#E0457B" stroke="#2C4A33" strokeWidth="3" strokeLinejoin="round" />
      <path d="M118 116 L128 132 L112 126 Z" fill="#E0457B" stroke="#2C4A33" strokeWidth="3" strokeLinejoin="round" />
      <g fill="#F3B61F"><circle cx="98" cy="111" r="2.2" /><circle cx="110" cy="114" r="2.2" /><circle cx="122" cy="111" r="2.2" /></g>
      {/* cara */}
      {ojos}
      <ellipse cx="80" cy="166" rx="8" ry="5" fill="#F29BB7" opacity=".85" />
      <ellipse cx="140" cy="166" rx="8" ry="5" fill="#F29BB7" opacity=".85" />
      {boca}
      {/* brazo izquierdo */}
      <path d="M74 178 C62 176 52 168 46 158" stroke="#6E5440" strokeWidth="6" strokeLinecap="round" fill="none" />
      <ellipse cx="44" cy="154" rx="6" ry="9" fill="#8DB58A" stroke="#2C4A33" strokeWidth="2.5" transform="rotate(-30 44 154)" />
      {/* brazo derecho con ganchito */}
      <g className="mascota-brazo">
        <path d="M146 178 C160 172 170 160 176 146" stroke="#6E5440" strokeWidth="6" strokeLinecap="round" fill="none" />
        <g transform="translate(160 104) scale(.34)">
          <path d="M60 36 V29 C60 23 67 21 69 14 C71 7 65 2 59 3 C54 4 51 8 52 12" fill="none" stroke="#1E1B18" strokeWidth="9" strokeLinecap="round" />
          <path d="M60 36 L107 72 C111 75 109 80 104 80 H16 C11 80 9 75 13 72 Z" fill="none" stroke="#1E1B18" strokeWidth="9" strokeLinejoin="round" />
        </g>
      </g>
      {/* piecitos */}
      <ellipse cx="94" cy="248" rx="14" ry="7" fill="#6E5440" />
      <ellipse cx="126" cy="248" rx="14" ry="7" fill="#6E5440" />
      {gesto === 'dormido' && (
        <g fill="#1F5C43" fontFamily="Fraunces, serif" fontWeight="700">
          <text x="160" y="96" fontSize="20">z</text>
          <text x="174" y="78" fontSize="26">Z</text>
        </g>
      )}
    </svg>
  );
}
