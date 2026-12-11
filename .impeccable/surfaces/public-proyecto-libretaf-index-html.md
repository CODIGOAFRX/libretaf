---
version: 1
slug: "public-proyecto-libretaf-index-html"
primary_target: "public/proyecto/libretaf/index.html"
related_targets: []
---

# App de LibretAF (public/proyecto/libretaf/index.html)

Modo: Operate. La persona completa tareas y apunta notas. El agente escribe por API y la web lo enseña en directo.
Público: Pedro y quien se registre desde el portfolio, en escritorio y en el móvil, varias veces al día.
Pantallas: acceso (entrar o crear cuenta), Hoy, Próximas, Sin fecha, Notas y Claves de API (con la documentación).
Estados: vacío, cargando, sin conexión, tareas vencidas, recién añadido por un agente, error de la API.
Elegido: «Calendario de taco» en el sorteo de dirección. Boceto aprobado: .impeccable/mocks/decision/assigned.html.

## Direction contract

THESIS: Cada día es una hoja de calendario de taco. La fecha, con un numeral negro condensado enorme, es el título, y la lista de hoy cuelga debajo. Rechaza el «Hoy» de Notion o Todoist con un encabezado pequeño y lista gris, y el panel de tarjetas.

OWN-WORLD: Papel blanco puro y tinta casi negra (#141414), con grises para lo secundario. El rojo de taco (#d4301f) solo marca hoy, los vencidos, la prioridad y el domingo. Archivo con eje de anchura: 62 % y 900 para el numeral, 75–80 % para los meses y la marca, 100 % para la interfaz. Filetes de 1 px. Un borde perforado arriba de la hoja. El estado se dibuja con la línea: lo hecho, tachado; lo del agente, con raya doble; nada se rotula dos veces. Modo oscuro: hoja negra y tinta hueso, con el mismo sistema.

STORY: Abres y ves el día con su numeral. Ves cuántas llevas, lo que te ha dejado el agente (raya doble y su nombre) y lo vencido en rojo. Tachas con un clic, apuntas una tarea o una nota sin salir de la hoja y creas una clave para tus agentes.

FIRST VIEWPORT: Escritorio: barra lateral de 220 px (marca, Hoy, Próximas, Sin fecha, Notas, Claves de API, la cuenta). La hoja central con el bloque de fecha (numeral de unos 168 px, mes, día de la semana y un contador «2/6 hechas» a la derecha) cerrado por un filete de 2 px. Debajo, el campo «Añadir tarea» (la acción principal) y las tareas. A la derecha, una columna de 300 px con las notas rápidas y su campo. Móvil: la hoja ocupa la pantalla, con el numeral a unos 110 px, pestañas abajo y un botón + flotante.

FORM: «Calendario de taco», el 4.º de la lista propia ordenada por resonancia. seed:e04cc0a4f426bcfc. Gesto propio: al cambiar de día, la hoja se arranca con un despegue por la perforación (la anterior se va y aparece la siguiente). Al completar la última tarea del día, el numeral se tacha con un trazo. Sin esa animación si hay reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
