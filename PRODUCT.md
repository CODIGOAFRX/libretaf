# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Igual que consigna: un Worker de Cloudflare con D1 y un Durable Object por cuenta, que empuja los cambios en tiempo real por WebSocket. El front es HTML, CSS y JS sin frameworks. Se sirve con una ruta del Worker en la zona pedrogomez.dev (`/proyecto/libretaf*`), sin pasar por Vercel.

## Users

- **Pedro**, el usuario principal. Lo abre a diario en escritorio y en el móvil para ver qué tiene que hacer hoy, marcar lo que va haciendo y apuntar algo rápido.
- **Sus agentes de IA**, que le organizan el día. Entran por API con una clave y crean, leen, completan y reordenan tareas y notas.
- **Quien visite el portfolio**. El registro es abierto y cada cuenta tiene sus datos y sus claves.

## Product Purpose

Una libreta personal con dos partes: tareas con check y notas rápidas. Un agente puede escribir en ella igual que la persona. Funciona si Pedro abre la web, ve el día que le han preparado sus agentes y lo va tachando sin fricción.

## Positioning

No pretende ser un Notion: es más pequeña y se hace para escribir en ella desde fuera. La API para agentes, con claves por cuenta y cambios que aparecen al momento en la pestaña abierta, es una parte central del producto, no un añadido.

## Operating Context

- Las tareas se reparten en «Hoy», «Próximas» y «Sin fecha». Cada una puede llevar fecha y una prioridad opcional.
- Las notas rápidas se apuntan en un segundo y se buscan después.
- Las claves de API se crean en los ajustes de la cuenta, se enseñan una sola vez y se pueden revocar.

## Capabilities and Constraints

- Cuentas con email y contraseña, y sesión por cookie. El registro es abierto.
- API REST con `Authorization: Bearer <clave>`, para tareas (crear, listar, completar, editar, reordenar, borrar) y notas (crear, listar, editar, borrar).
- Cambios en tiempo real entre pestañas, dispositivos y agentes.
- Todo el texto va en español de España. La CSP es estricta y no hay nada en línea en el HTML.

## Brand Commitments

- Se llama **LibretAF**, de la familia de MealsAF y SagaAF.
- El usuario fijó: sobria, amable y profesional, con pocos colores y fondo blanco o negro. Referencia: la estética de Notion, pero más simple.

## Evidence on Hand

No hay contenido real todavía. En las demos no se inventan testimonios ni cifras de uso.

## Product Principles

1. Lo primero es lo de hoy: abrir y saber qué toca.
2. Apuntar algo cuesta un gesto, tanto para la persona como para el agente.
3. La persona y el agente escriben en la misma libreta, y siempre se ve quién hizo cada cosa.
4. Quitar antes que añadir.

## Accessibility & Inclusion

WCAG 2.2 AA. Todo se puede hacer con teclado, se respeta `prefers-reduced-motion` y los checks son accesibles.
