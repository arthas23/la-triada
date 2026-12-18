# LA TRIADA · Ropa con historia

Tienda en línea de ropa de segunda mano de Santa Cruz de la Sierra, Bolivia.
Cada prenda es única. Se navega por "percheros" (estilos) y los pedidos se cierran por WhatsApp.

## Qué tiene

- **Perchero en la portada:** las prendas cuelgan de un riel; se pasan con flechas, el teclado o arrastrando, y se balancean al moverse.
- **Cinco percheros (estilos):** Surazo, Clásica, Calle, Trópico y Noche. Se combinan con filtros de tipo, talla y precio.
- **Bolsa y pedido por WhatsApp:** al pedir, las prendas quedan reservadas 30 minutos y se abre WhatsApp con el mensaje ya escrito (código, prendas y total). Si dos personas piden la misma prenda, gana la primera.
- **Panel en `/panel`:** resumen de ventas, inventario (precios, publicar o programar, destacar, subir foto con recorte automático), pedidos (confirmar → pagado → entregado, o cancelar, lo que libera las prendas) y la página (número de WhatsApp, textos y redes).
- **Marca propia:** el logo es un gancho de tres puntos; la mascota se llama Bochi y es un toborochi florecido.

## Requisitos

- Node 22 o superior
- MongoDB local (`mongodb://127.0.0.1:27017`)
- Python 3 con Pillow, numpy y scipy, solo para recortar fotos nuevas desde el panel

## Puesta en marcha

```bash
cd server && npm install
npm run seed          # carga percheros, prendas y el usuario admin
cd ../web && npm install && npm run build
cd ../server && npm start   # http://localhost:4000
```

La primera vez, el servidor crea `server/.env` con un secreto aleatorio. El seed deja el acceso al panel en `server/ADMIN-ACCESO.txt`. Ninguno de los dos archivos se sube al repositorio.

Para desarrollar, deja `npm run dev` corriendo en `server/` y `npm run dev` en `web/` (Vite, en el puerto 5173, reenvía `/api` al servidor).

## Estructura

```
server/   API Express + MongoDB, tareas periódicas (vencer reservas, publicar programadas)
  public/prendas/  fotos recortadas (webp) y manifiesto
web/      React + Vite (tienda y panel)
tools/    scripts de recorte de fotos (Python)
```
