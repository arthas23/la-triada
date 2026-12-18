import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, evento } from './api.js';

const Ctx = createContext(null);
const CLAVE = 'lt_bolsa';

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; }
}

export function BolsaProvider({ children }) {
  // cada item: { _id, slug, titulo, precio, talla_etiqueta, imagenes, color_fondo, agregado }
  const [items, setItems] = useState(leer);
  const [abierta, setAbierta] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  useEffect(() => { localStorage.setItem(CLAVE, JSON.stringify(items)); }, [items]);

  const agregar = useCallback((p) => {
    setItems((xs) => (xs.some((x) => x._id === p._id) ? xs : [...xs, {
      _id: p._id, slug: p.slug, titulo: p.titulo, precio: p.precio, talla_etiqueta: p.talla_etiqueta,
      imagenes: p.imagenes, color_fondo: p.color_fondo, marca: p.marca, agregado: Date.now(),
    }]));
    evento('add_to_cart', { id: p._id, precio: p.precio });
    setAviso(null);
    setAbierta(true);
  }, []);

  const quitar = useCallback((id) => setItems((xs) => xs.filter((x) => x._id !== id)), []);
  const vaciar = useCallback(() => setItems([]), []);

  /** Consulta al servidor y retira lo que ya no está disponible (RF-08). */
  const verificar = useCallback(async () => {
    const actuales = leer();
    if (!actuales.length) return [];
    const r = await api('/productos/disponibilidad', { metodo: 'POST', cuerpo: { ids: actuales.map((x) => x._id) } });
    if (r.no_disponibles.length) {
      const fuera = new Set(r.no_disponibles.map((x) => x._id));
      setItems((xs) => xs.filter((x) => !fuera.has(x._id)));
      setAviso({
        tipo: 'perdida',
        texto: `${r.no_disponibles.map((x) => x.titulo).join(', ')} ya no ${r.no_disponibles.length > 1 ? 'están disponibles' : 'está disponible'}. ${r.no_disponibles.length > 1 ? 'Las sacamos' : 'La sacamos'} de tu bolsa.`,
      });
    }
    // refresca precios por si cambiaron
    const frescos = new Map(r.disponibles.map((d) => [d._id, d]));
    setItems((xs) => xs.map((x) => (frescos.has(x._id) ? { ...x, precio: frescos.get(x._id).precio } : x)));
    return r.no_disponibles;
  }, []);

  useEffect(() => { verificar().catch(() => {}); }, [verificar]);

  const valor = useMemo(() => ({
    items, abierta, setAbierta, agregar, quitar, vaciar, verificar, aviso, setAviso,
    total: items.reduce((s, x) => s + (x.precio || 0), 0),
    tiene: (id) => items.some((x) => x._id === id),
  }), [items, abierta, agregar, quitar, vaciar, verificar, aviso]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useBolsa = () => useContext(Ctx);
