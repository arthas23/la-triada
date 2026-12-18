export class ApiError extends Error {
  constructor(status, cuerpo) {
    super(cuerpo?.error?.mensaje || 'Algo salió mal.');
    this.status = status;
    this.codigo = cuerpo?.error?.codigo;
    this.detalles = cuerpo?.error?.detalles;
  }
}

export async function api(ruta, { metodo = 'GET', cuerpo, headers = {} } = {}) {
  const res = await fetch(`/api${ruta}`, {
    method: metodo,
    credentials: 'same-origin',
    headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, datos);
  return datos;
}

export const bs = (n) => `Bs ${Number(n || 0).toLocaleString('es-BO')}`;

// Origen de la visita (UTM), guardado al entrar
export function guardarUtm() {
  const p = new URLSearchParams(location.search);
  const utm = {};
  for (const [k, v] of p) if (k.startsWith('utm_')) utm[k] = v;
  if (Object.keys(utm).length && !sessionStorage.getItem('lt_utm')) sessionStorage.setItem('lt_utm', JSON.stringify(utm));
}
export const leerUtm = () => JSON.parse(sessionStorage.getItem('lt_utm') || 'null');

export function evento(tipo, datos) {
  try {
    navigator.sendBeacon?.('/api/eventos', new Blob([JSON.stringify({ tipo, datos })], { type: 'application/json' }));
  } catch { /* sin analítica no pasa nada */ }
}
