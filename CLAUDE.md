# LibretAF

Tareas con check y notas rápidas, en las que tus agentes también pueden escribir con una clave de API. Está en pedrogomez.dev/proyecto/libretaf y todo va en español de España.

- Producto: [PRODUCT.md](PRODUCT.md). Sistema visual: [DESIGN.md](DESIGN.md), un «Calendario de taco»: papel blanco o negro, numeral condensado de Archivo y el rojo solo para hoy, lo atrasado, la prioridad y el domingo.
- Contrato de dirección: `.impeccable/surfaces/public-proyecto-libretaf-index-html.md`. Léelo antes de tocar la interfaz.
- Stack: HTML, CSS y JS sin frameworks en `public/proyecto/libretaf/`. El Worker está en `src/index.js`, con un Durable Object por cuenta en `src/libreta.js` (tareas, notas y WebSocket). Cuentas, sesiones y claves de API van en D1 (`migrations/`).
- La API es la misma para la web (cookie más la cabecera `X-LibretAF: 1`) y para los agentes (`Authorization: Bearer laf_…`). `GET /proyecto/libretaf/api` devuelve el índice de rutas.
- En local: aplica las migraciones con `npm run db:migrate:local` y arranca con `npx.cmd wrangler dev --port 8788 --infer-origin-from-routes=false --local-protocol http`.
- Comprobaciones: `npm run check`.
- Cada cambio en `app.css` o `app.js` sube su `?v=` en `index.html`.
- La CSP es estricta (`script-src 'self'`, `style-src 'self'`): nada en línea en el HTML. El tema se aplica antes de pintar desde `theme.js`.
- Despliegue: `npm run db:migrate` (si hay migraciones nuevas) y `npm run deploy`. Se sirve con una ruta del Worker en la zona, sin pasar por Vercel.
- Antes de dar por terminado un cambio visual: escritorio (1440×900) y móvil (390×844), y `/impeccable audit`.
