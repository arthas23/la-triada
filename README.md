# LA TRIADA · Ropa con historia

Tienda en línea de ropa de segunda mano de Santa Cruz de la Sierra, Bolivia. Cada prenda es única
(una unidad por SKU): el visitante recorre los percheros, arma su bolsa sin crear cuenta y confirma
el pedido por WhatsApp. La tienda administra inventario, pedidos y la portada desde un panel con roles.

Este repositorio reúne la **tienda web** (React), el **Core API** (Express 5) y la **base de datos**
(MongoDB local), junto con las fotos ya recortadas de las 83 prendas y los scripts que las prepararon.

## Contenido

- [Quiénes somos](#quiénes-somos)
- [Qué incluye](#qué-incluye)
- [Stack](#stack)
- [Por qué esta tecnología](#por-qué-esta-tecnología)
- [Requisitos](#requisitos)
- [Instalación](#instalación)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Estado del Core API](#estado-del-core-api)
- [Seguridad](#seguridad)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Datos semilla](#datos-semilla)
- [Fotos de las prendas](#fotos-de-las-prendas)
- [Pruebas](#pruebas)
- [Entornos y despliegue](#entornos-y-despliegue)
- [Contribuir](#contribuir)
- [Créditos y licencias](#créditos-y-licencias)

## Quiénes somos

LA TRIADA es una tienda de ropa de segunda mano de Santa Cruz de la Sierra. Elegimos cada prenda una
por una, la revisamos a mano y la colgamos en uno de nuestros cinco percheros:

| Perchero | Para qué |
|---|---|
| **Surazo** | Para cuando entra el sur: abrigos, chompas y chaquetas |
| **Clásica** | Oficina, misa y almuerzo familiar |
| **Calle** | Del Cristo al Equipetrol: lo de todos los días |
| **Trópico** | Calor camba, 34 °C a la sombra |
| **Noche** | Brillos, encaje y boliche |

Creemos que la ropa con historia merece una segunda vuelta. No vendemos por mayor ni repetimos
modelos: cuando una prenda se va, se va. Por eso la tienda no tiene carrito con cobro en línea:
la conversación sigue por WhatsApp, como se compra en Santa Cruz, y la entrega se coordina en la ciudad.

La marca es propia: el logo es un gancho de ropa con tres puntos (la tríada) y la mascota se llama
**Bochi**, un toborochi florecido con bufanda y un ganchito en la mano.

## Qué incluye

**Tienda pública**

| Ruta | Pantalla |
|---|---|
| `/` | Portada: perchero animado con las prendas colgadas, filtros por perchero, los cinco percheros, vitrina de destacadas, cómo comprar y redes |
| `/tienda` | Catálogo completo con filtros combinables (tipo, talla, precio, disponibilidad y búsqueda) y vista en rejilla o perchero |
| `/estilo/:estilo` | Catálogo de un perchero (`surazo`, `clasica`, `calle`, `tropico`, `noche`) |
| `/prenda/:slug` | Ficha de la prenda: fotos, datos, aviso de pieza única, compartir y prendas del mismo perchero |
| `/pedido/:codigo` | Pedido creado: cuenta regresiva de la reserva y botón para enviar el mensaje por WhatsApp |
| `/vendidas` | «Ya se fueron»: archivo de prendas vendidas |
| `/privacidad` | Aviso de privacidad |

**Panel administrativo** (`/panel`, carga diferida)

| Sección | Rol | Contenido |
|---|---|---|
| Acceso | — | Inicio de sesión con bloqueo por intentos fallidos |
| Resumen | Administrador | Ventas del período, promedio y mejor semana; ventas por semana; inventario y pedidos por atender |
| Inventario | Administrador, curador | Prendas: precio, publicar, programar, destacar, medidas y foto con recorte automático |
| Pedidos | Administrador | Pedidos por estado, cambio de estado, extender la reserva y enlace al WhatsApp del cliente |
| Página y redes | Administrador | Número de WhatsApp, textos de la portada, redes sociales y percheros |

Reglas de negocio que respeta el sistema:

- La reserva del pedido es todo o nada: si alguna prenda ya no está disponible, el servidor responde
  `409` con las prendas que faltan, libera las que alcanzó a reservar y la bolsa avisa cuál fue.
- Cada pedido viaja con `Idempotency-Key`: un doble clic no crea dos pedidos. El total lo calcula
  el servidor, nunca el navegador.
- Las prendas de un pedido quedan reservadas 30 minutos; una tarea cada minuto libera las reservas vencidas.
- Estados del pedido: `pendiente → confirmado → pagado → entregado`, o `cancelado` desde pendiente
  o confirmado. Cancelar devuelve las prendas a la tienda; pagado las pasa a «Ya se fueron».
- El enlace `wa.me` lleva el código, las prendas y el total, sin el teléfono del cliente.
- El API público nunca devuelve el costo de las prendas, y el número de WhatsApp de la tienda no se
  expone en `/api/sitio`.
- El acceso al panel se bloquea 15 minutos tras 5 intentos fallidos.
- La bolsa guarda solo IDs en `localStorage` y se verifica contra el servidor al abrirse.

## Stack

| Capa | Herramienta |
|---|---|
| Interfaz | React 19.3, React Router 7, CSS propio con variables (sin framework) |
| Tipografías | Fraunces (títulos) y Bricolage Grotesque (texto), de Google Fonts |
| Build | Vite 8 con `@vitejs/plugin-react` |
| Core API | Node.js 24, Express 5 (ESM) |
| Base de datos | MongoDB 9 local, driver oficial `mongodb` 7 |
| Contraseñas y sesión | `scrypt` de Node con sal por usuario; cookie `httpOnly` firmada con HMAC |
| Fotos | Python 3 con Pillow, NumPy y SciPy; salida en WebP |
| Animación | Web Animations API (balanceo de las prendas) y transiciones CSS |

## Por qué esta tecnología

- **React + Vite:** el perchero es interactivo (arrastrar, teclado, balanceo) y React mantiene la
  bolsa, los filtros y la portada sincronizados. Vite compila en menos de un segundo y separa el
  panel en su propio paquete, así quien compra no descarga el panel.
- **CSS propio en vez de Tailwind:** la tienda no debía parecer «de las básicas». Con variables CSS
  propias (papel, tinta, verde de la bandera cruceña, rosado y amarillo del tajibo) cada pantalla
  tiene su identidad y el CSS completo pesa unos 28 KB.
- **Express 5:** pocas rutas, sin capas de más; Express 5 maneja los errores de las funciones
  `async` sin envoltorios.
- **MongoDB:** cada prenda es un documento con campos opcionales (medidas, fotos extra, programación),
  que encajan mejor en documentos que en tablas. Para no depender de transacciones (la instancia
  local no es replica set), la reserva usa un `findOneAndUpdate` condicional por prenda: solo una
  persona puede pasar una prenda de `disponible` a `reservada`.
- **Sin dependencias de más:** el Core API usa solo `express` y `mongodb`. Las contraseñas usan
  `scrypt` y la sesión usa HMAC, ambos del módulo `crypto` de Node: menos paquetes que actualizar.
- **WhatsApp en vez de cobro en línea:** así compran los clientes en Santa Cruz y evita manejar
  tarjetas o pasarelas de pago.
- **Python para las fotos:** las fotos de origen tienen fondo de color liso; el script quita ese
  fondo, conserva la sombra suave y entrega tres tamaños en WebP. Se corre una vez por foto, no en
  cada visita.

## Requisitos

- Node.js 22 o superior (probado con Node 24) y npm.
- MongoDB local en `127.0.0.1:27017` (probado con MongoDB 9). No hace falta replica set.
- Opcional, para subir fotos nuevas desde el panel: Python 3 con `pillow`, `numpy` y `scipy`.
- Opcional, para administrar la base a mano: `mongosh` o MongoDB Compass.

## Instalación

```bash
git clone https://github.com/arthas23/la-triada.git
cd la-triada
cd server && npm install
cd ../web && npm install
```

### MongoDB local

Instala MongoDB Community Server y déjalo corriendo como servicio. En Windows el instalador lo
registra como servicio «MongoDB»; si no, a mano:

```bash
mongod --dbpath <carpeta_de_datos>
```

Con eso, `MONGODB_URI` es `mongodb://127.0.0.1:27017` (el valor por defecto). La tienda usa su
propia base, `la_triada`, y no toca otras bases de la misma instancia.

### Base de datos

El seed crea los índices, carga los cinco percheros, los 16 tipos de prenda, las 83 prendas, el
contenido del sitio (WhatsApp, textos y redes) y el primer administrador:

```bash
cd server
npm run seed               # agrega lo que falte, sin borrar nada
npm run seed -- --reset    # borra prendas, percheros y tipos y los vuelve a cargar
```

Las credenciales del administrador quedan en `server/ADMIN-ACCESO.txt` (no se versiona). Guárdalas
en un lugar seguro y borra el archivo.

Colecciones: `products`, `styles`, `garment_types`, `orders`, `customers`, `users`, `site_content`,
`events` y `counters` (numeración de SKU y de pedidos).

### Core API

```bash
cd web && npm run build   # la tienda compilada en web/dist
cd ../server && npm start # http://localhost:4000, GET /api/health responde el estado
```

La primera vez el servidor crea `server/.env` a partir de `server/.env.example`, con un
`SESSION_SECRET` aleatorio. No arranca si el secreto falta o tiene menos de 32 caracteres. El mismo
servidor entrega el API, las fotos (`/prendas`) y la tienda compilada.

### Desarrollo

```bash
cd server && npm run dev   # Core API en :4000 con recarga (--watch)
cd web && npm run dev      # Vite en :5173; reenvía /api y /prendas al :4000
```

## Variables de entorno

La plantilla es `server/.env.example`. Los valores reales viven en `server/.env`, que nunca se versiona.
Todas tienen valor por defecto salvo `SESSION_SECRET`, que el servidor genera la primera vez.

| Variable | Uso |
|---|---|
| `PORT` | Puerto del Core API (4000) |
| `MONGODB_URI` | Conexión a MongoDB (`mongodb://127.0.0.1:27017`) |
| `MONGODB_DB` | Base de la tienda (`la_triada`) |
| `SESSION_SECRET` | Secreto HMAC de la cookie de sesión del panel (32 caracteres como mínimo) |
| `RESERVA_MINUTOS` | Minutos que una prenda queda reservada tras el pedido (30) |
| `LOGIN_MAX_INTENTOS`, `LOGIN_BLOQUEO_MIN` | Intentos fallidos antes del bloqueo (5) y minutos de bloqueo (15) |
| `CURRENCY_CODE` | Moneda ISO 4217 (`BOB`) |
| `PYTHON` | Ejecutable de Python para recortar fotos subidas desde el panel (`python`) |
| `COOKIE_SECURE` | `true` en producción con HTTPS: la cookie del panel solo viaja cifrada y se activa HSTS (`false`) |
| `TRUST_PROXY` | Saltos de proxy confiables para leer la IP real en los límites por IP; `1` detrás de un proxy (`0`) |

El número de WhatsApp de la tienda no es una variable: se guarda en la base (`site_content`) y se
cambia desde **Panel → Página y redes**.

## Scripts

| Comando | Dónde | Qué hace |
|---|---|---|
| `npm start` | `server/` | Core API sin recarga |
| `npm run dev` | `server/` | Core API con recarga (`node --watch`) |
| `npm run seed` | `server/` | Índices, percheros, tipos, prendas, sitio y primer administrador |
| `npm run seed -- --reset` | `server/` | Borra prendas, percheros y tipos y los vuelve a cargar |
| `npm run migrar` | `server/` | Copia la base local (prendas, pedidos, panel, fotos subidas) a MongoDB Atlas; pide la dirección sin mostrarla |
| `npm run dev` | `web/` | Servidor de desarrollo de Vite en `:5173` |
| `npm run build` | `web/` | Build de producción en `web/dist` |
| `npm run preview` | `web/` | Sirve el build para revisarlo |
| `python tools/recortar.py` | raíz | Recorta las fotos de origen y genera los WebP |
| `python tools/manifiesto.py <fichas> server/public/prendas` | raíz | Genera las miniaturas y `manifiesto.json` |
| `python tools/quitar_ganchos.py server/public/prendas` | raíz | Borra el gancho propio de cada foto para que todas cuelguen del mismo gancho dibujado |
| `python tools/ganchos.py server/public/prendas` | raíz | Calcula de dónde cuelga cada prenda (gancho, percha sin gancho o pinzas) |

## Estado del Core API

El Core API vive en `server/src/`: `index.js` (aplicación, cabeceras de seguridad, límites por IP y
tareas), `auth.js`, `pedidos.js`, `rutas-publicas.js` y `rutas-admin.js`. `GET /api/health` responde
el estado de la base. Cada minuto corre una tarea que libera reservas vencidas y publica las prendas
programadas.

| Grupo | Rutas implementadas |
|---|---|
| Autenticación | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/yo` |
| Públicas | `GET /api/sitio`, `/api/productos`, `/api/productos/:slug`, `/api/archivo`; `POST /api/productos/disponibilidad`, `/api/pedidos`, `/api/eventos` |
| Panel (`/api/admin`, con sesión) | `GET /resumen`; productos (`GET`, `POST`, `PATCH`, `POST /productos/:id/foto`); pedidos (`GET`, `PATCH /pedidos/:codigo`, `POST /pedidos/:codigo/extender`); sitio (`GET`, `PUT`); `PATCH /estilos/:slug` |

Autenticación: el inicio de sesión deja una cookie `lt_sesion` `httpOnly` y `SameSite=Strict`, firmada
con HMAC y con vencimiento. Los roles son `admin` (todo el panel) y `curador` (solo inventario).
Las contraseñas exigen 12 caracteres como mínimo, con mayúsculas y minúsculas.

`/api/pedidos` y `/api/auth/login` tienen límite de peticiones por IP.

**Pendiente respecto del PRD de referencia:** colecciones, asistente con IA, pronóstico de ventas,
documentos de finanzas, importación CSV y recuperación de contraseña por correo.

## Seguridad

- **Secretos fuera del repositorio:** `server/.env` y `server/ADMIN-ACCESO.txt` están en `.gitignore`;
  el historial no contiene contraseñas, secretos ni correos personales.
- **Contraseñas:** `scrypt` con sal por usuario y comparación en tiempo constante. Un correo que no
  existe tarda lo mismo que uno que sí, para no revelar qué cuentas existen.
- **Sesión:** cookie `httpOnly`, `SameSite=Strict` y, en producción, `Secure`, firmada con HMAC y con
  vencimiento de 8 horas. El rol se lee de la base en cada petición: desactivar un usuario
  (`activo: false`) o subir su `sesion_version` cierra sus sesiones al instante.
- **Bloqueo y límites:** 5 intentos fallidos bloquean el acceso 15 minutos; login, pedidos, eventos y
  disponibilidad tienen límite de peticiones por IP.
- **Entradas:** cuerpos JSON de 100 KB como máximo (16 MB solo para subir fotos desde el panel);
  los campos se validan por tipo, así un objeto como `{"$ne": null}` nunca llega a una consulta;
  las medidas y fechas del panel se limpian antes de guardarse.
- **Cabeceras:** `Content-Security-Policy` (solo recursos propios y las fuentes de Google),
  `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y,
  con `COOKIE_SECURE=true`, `Strict-Transport-Security`.
- **Datos públicos:** el API público no devuelve el costo, las reservas ni el número de WhatsApp de
  la tienda. Un pedido repetido con la misma `Idempotency-Key` solo se devuelve al mismo teléfono.
- **Fotos:** se guardan como WebP nuevos, sin metadatos EXIF; el recorte corre con `execFile`, sin shell.
- **Dependencias:** `npm audit` sin vulnerabilidades conocidas en `server/` y `web/`.

## Estructura del repositorio

```
.
├── server/                   Core API en Express 5
│   ├── src/
│   │   ├── index.js          Aplicación, seguridad, límites, estáticos y tareas periódicas
│   │   ├── config.js         Lee server/.env y crea el secreto la primera vez
│   │   ├── db.js             Conexión, índices y contadores
│   │   ├── auth.js           Inicio de sesión, bloqueo, roles y cookie firmada
│   │   ├── pedidos.js        Reservas, estados, WhatsApp y liberación de vencidas
│   │   ├── rutas-publicas.js API de la tienda
│   │   ├── rutas-admin.js    API del panel
│   │   ├── catalogo.js       Percheros, tipos y las 83 prendas iniciales
│   │   └── seed.js           Carga inicial y primer administrador
│   ├── public/prendas/       Fotos recortadas (WebP) y manifiesto.json
│   └── .env.example          Plantilla de variables
├── web/                      Tienda y panel en React (Vite)
│   ├── public/favicon.svg
│   └── src/
│       ├── marca.jsx         Logo y mascota Bochi en SVG
│       ├── Perchero.jsx      Perchero animado
│       ├── Colgado.jsx       Prenda colgada del riel: gancho, percha o pinzas
│       ├── Bolsa.jsx         Bolsa y pedido por WhatsApp
│       ├── paginas/          Inicio, Tienda, Prenda, PedidoListo, Vendidas, Privacidad
│       ├── panel/            Resumen, Inventario, Pedidos, Página y redes
│       └── estilos.css       Tokens de diseño y estilos de la tienda
└── tools/                    Recorte de fotos (Python)
```

## Datos semilla

- `server/src/catalogo.js`: 83 prendas de las fotos de origen, con título, marca,
  talla, tipo, perchero y precio en bolivianos. **Los precios son provisionales**; la condición y las
  medidas se completan desde el panel.
- El sitio arranca con el WhatsApp de la tienda, los textos de la portada y las redes (Instagram,
  TikTok y Facebook) sin enlace; se completan en el panel.
- No hay pedidos ni clientes de prueba: la base arranca limpia y el primer pedido real es `TRI-<año>-0001`.

## Fotos de las prendas

Las fotos de origen son tarjetas con la prenda sobre un fondo de color liso. `tools/recortar.py`:

1. Detecta el color exacto del fondo y lo quita por distancia de color en el espacio Lab.
2. Conserva la sombra como negro semitransparente y limpia el color del fondo en los bordes.
3. Quita el título de la tarjeta.
4. Guarda tres WebP por prenda: `slug.webp` (recorte), `slug-sm.webp` (420 px, para listas) y
   `slug-ficha.webp` (tarjeta original).

`tools/manifiesto.py` genera las miniaturas que falten y `server/public/prendas/manifiesto.json`
(medidas y color de fondo de cada foto), que la portada usa para cambiar el color del fondo según
la prenda.

**Cómo cuelga cada prenda.** No todas las fotos traen la percha entera, así que `tools/ganchos.py`
guarda en el manifiesto de dónde cuelga cada una (revisado a mano, foto por foto):

| Tipo | Fotos | Qué hace la web |
|---|---|---|
| `gancho` | 48 | La foto trae su gancho: la punta va al riel |
| `barra` | 17 | La percha quedó sin gancho (o es una polera sin percha): se dibuja el gancho y su cuello baja hasta la percha o el cuello de la prenda; si la foto cortó la cima, también se completan los brazos |
| `sin` | 18 | Shorts, faldas y tops de tiras: se dibuja una percha con dos pinzas que muerden el borde |

La prenda se balancea desde el punto donde toca el riel. `Colgado.jsx` lo resuelve igual en el
perchero, las tarjetas, la ficha y las cartas de los percheros. Al cargar, el seed pone `?v=` en
cada foto para que el navegador no muestre una versión vieja de su caché. Desde el panel, **Inventario → Foto** sube una imagen y corre el mismo recorte en el servidor.

**Diseño del perchero.** Se pensó como un riel de tienda real:

- **Escala real.** Cada prenda se muestra a su ancho aproximado según el tipo (abrigo unos 66 cm,
  blusa 50 cm, crop top 38 cm; tabla `ANCHO_CM` en `Colgado.jsx`), todas con la misma escala.
- **Una sola línea de ganchos.** Las vecinas no se achican: todas cuelgan a la misma altura y solo
  se apagan un poco para que la elegida mande.
- **Herrajes iguales.** El gancho dibujado es de plástico negro, como los de las fotos; el riel es un
  tubo cromado con dos rosetas en la pared.
- **Una sola luz.** Sombra suave de cada prenda y del riel sobre la pared, y un halo cálido detrás
  de la elegida.
- **Etiqueta atada a su prenda.** En pantallas anchas la elegida queda a la izquierda y la etiqueta
  de precio cuelga a su lado con un hilo; las siguientes dejan ese espacio libre.
- **Movimiento.** Vaivén lento en reposo (cada prenda con su ritmo) más el balanceo al moverlas,
  siempre desde el gancho. Con "reducir movimiento" activado, no se mueven.

Herramientas de diseño usadas: las skills [taste-skill](https://github.com/Leonxlnx/taste-skill),
[ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) e
[impeccable](https://github.com/pbakaus/impeccable) como criterio y lista de revisión.

## Pruebas

Todavía no hay pruebas automáticas ni integración continua. Lo que se probó a mano antes de la
primera versión:

- Pedido nuevo (`201`), doble envío con la misma `Idempotency-Key` (`200`, sin duplicar) y prenda
  tomada por otra persona (`409`).
- Pedido de dos prendas con una ya reservada: `409` y la otra sigue disponible.
- Datos inválidos (`400` con el detalle de cada campo) y el costo ausente en el API público.
- Panel: `401` sin sesión, transición inválida (`409`), cancelar libera las prendas y el bloqueo
  tras 5 intentos (`429`).
- Seguridad: cookie falsificada (`401`), inyección en el login (`400`), cuerpo de más de 100 KB
  (`413`), JSON mal formado (`400`), reuso de `Idempotency-Key` con otro teléfono (`409`) y
  medidas con claves `$` descartadas.
- La tienda en escritorio (1366 px) y en celular (375 px).

```bash
cd web && npm run build   # la compilación debe terminar sin errores
```

## Entornos y despliegue

| Entorno | Rama | Tienda | Datos |
|---|---|---|---|
| Local | `main` | `http://localhost:4000` (o Vite en `:5173`) | MongoDB local, base `la_triada` |
| Producción | `main` | [la-triada.onrender.com](https://la-triada.onrender.com) (Render, Docker) | MongoDB Atlas, base `la_triada` |

La tienda entera (página, Core API y fotos) corre como **un solo servicio** con el `Dockerfile`
de la raíz: compila `web/dist`, instala Node y Python (Pillow, numpy, scipy) para recortar las fotos
nuevas, y arranca `server/`. Las fotos del catálogo vienen en el repositorio; las que se suben desde el
panel se guardan también en MongoDB (GridFS, colección `fotos`), así no se pierden cuando el servidor
se reinicia con el disco vacío.

### Publicar en Render + MongoDB Atlas

1. **Atlas:** crea un clúster gratis (M0), un usuario de base de datos y, en *Network Access*,
   permite `0.0.0.0/0` (Render no tiene IP fija en el plan gratis). Copia la dirección
   `mongodb+srv://...`.
2. **Pasar los datos:** en `server/` corre `npm run migrar` y pega esa dirección cuando la pida.
   Copia prendas, pedidos, el usuario del panel y las fotos subidas.
3. **Render:** *New → Blueprint*, elige este repositorio; `render.yaml` crea el servicio
   `la-triada`. Pega `MONGODB_URI` cuando Render la pida. `SESSION_SECRET` se genera solo.
4. Al terminar el despliegue, la tienda queda en `https://la-triada.onrender.com` (o el nombre que
   Render asigne) y el panel en `/panel`, con el mismo usuario y contraseña que en local.

En el plan gratis de Render el servicio se duerme tras 15 minutos sin visitas y la primera visita
tarda cerca de un minuto en despertar. Para una tienda abierta todo el día conviene el plan pagado
más barato. El servicio se creó desde la URL pública del repositorio, así que después de cada `git push`
hay que entrar a Render y usar *Manual Deploy → Deploy latest commit* (o conectar la cuenta de GitHub
en Render para que se despliegue solo).

## Contribuir

Ramas `feat/<tema>` desde `main` y pull request hacia `main`. Commits en español con
[Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/). Nunca se versionan
`server/.env` ni `server/ADMIN-ACCESO.txt`.

## Créditos y licencias

- Logo, mascota Bochi y diseño de interfaz: creados para este proyecto.
- Fotografías de las prendas: inventario de LA TRIADA.
- Fraunces y Bricolage Grotesque: SIL Open Font License, servidas por Google Fonts.
- Las marcas de las prendas pertenecen a sus dueños y se muestran solo para identificarlas.

Proyecto personal; no se distribuye bajo licencia abierta.
