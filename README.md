# LibretAF

Tareas con check y notas rápidas. Tus agentes también pueden escribir en ella: cada cuenta crea claves de API y lo que un agente añade aparece al momento en la web, firmado con el nombre de la clave.

**Demo:** https://www.pedrogomez.dev/proyecto/libretaf/

## Qué tiene

- **Hoy**: la hoja del día, con el número del día en grande. Debajo van las tareas atrasadas, las de hoy y las hechas. Con las flechas pasas de un día a otro y la hoja se arranca como en un calendario de taco.
- **Próximas** (agrupadas por día) y **Sin fecha**.
- **Notas rápidas**: Intro guarda. Se pueden buscar y fijar.
- **Claves y ajustes**: claves de API por agente, la documentación de la API, el tema (sistema, claro u oscuro) y la cuenta.
- Tiempo real por WebSocket entre pestañas, dispositivos y agentes.
- Se reordena arrastrando o con Alt+↑/↓. La tecla `n` lleva al campo de añadir y ←/→ cambian de día.

## API para agentes

```sh
export LIBRETAF_KEY=laf_…   # créala en «Claves y ajustes»

# El día de hoy: tareas de hoy y atrasadas, próximas y últimas notas
curl https://www.pedrogomez.dev/proyecto/libretaf/api/today -H "Authorization: Bearer $LIBRETAF_KEY"

# Añadir varias tareas
curl -X POST https://www.pedrogomez.dev/proyecto/libretaf/api/tasks \
  -H "Authorization: Bearer $LIBRETAF_KEY" -H "Content-Type: application/json" \
  -d '{"tasks":[{"title":"Revisar el correo","due":"today","priority":true},{"title":"Llamar al banco","due":"tomorrow"}]}'
```

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/today` | Resumen del día |
| GET | `/tasks?view=today\|upcoming\|nodate\|done\|all` | Lista tareas |
| POST | `/tasks` | `{ title, due, priority, detail, done, top }` o `{ tasks: [...] }` (hasta 50) |
| GET, PATCH, DELETE | `/tasks/:id` | Lee, cambia o borra una tarea |
| POST | `/tasks/reorder` | `{ ids: [...] }` en el orden nuevo |
| DELETE | `/tasks/done` | Borra las hechas |
| GET | `/notes?q=` | Lista o busca notas |
| POST | `/notes` | `{ text, pinned }` |
| GET, PATCH, DELETE | `/notes/:id` | Lee, cambia o borra una nota |

`due` admite `AAAA-MM-DD`, `"today"`, `"tomorrow"` o `null`. «Hoy» se calcula en la zona horaria de la cuenta. Hay un límite de 120 peticiones por minuto por clave. Una clave no puede tocar la cuenta, ni las claves, ni la sesión.

## Stack

- Un Worker de Cloudflare (`src/index.js`) con D1 para las cuentas, las sesiones y las claves, que se guardan con SHA-256 (nunca en claro).
- Un Durable Object por cuenta (`src/libreta.js`) con SQLite para las tareas y las notas, y WebSocket con hibernación.
- El front es HTML, CSS y JS sin frameworks, con una CSP estricta, la fuente Archivo alojada en el propio servidor, `light-dark()`, `<dialog>` y view transitions.

## Desarrollo

```sh
npm install
npm run db:migrate:local
npx wrangler dev --port 8788 --infer-origin-from-routes=false --local-protocol http
npm run check
```

© 2027 Pedro Gómez
