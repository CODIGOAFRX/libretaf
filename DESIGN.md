---
name: LibretAF
description: Tareas con check y notas rápidas en las que también escriben tus agentes, dibujadas como la hoja de un calendario de taco.
colors:
  paper: "#ffffff"
  paper-2: "#fafaf9"
  canvas: "#f2f2f0"
  ink: "#141414"
  ink-2: "#575757"
  ink-3: "#737373"
  rule: "#ebebe8"
  rule-2: "#dededa"
  hover: "#f4f4f2"
  taco-red: "#cf2e1d"
  red-wash: "#fdf0ee"
  fresh: "#f6f3e6"
  paper-dark: "#0f0f0f"
  paper-2-dark: "#141414"
  canvas-dark: "#070707"
  ink-dark: "#ecebe6"
  ink-2-dark: "#a8a7a1"
  ink-3-dark: "#8e8d88"
  rule-dark: "#242423"
  rule-2-dark: "#333331"
  hover-dark: "#1a1a19"
  taco-red-dark: "#ff6250"
  red-wash-dark: "#2a1310"
  fresh-dark: "#22201a"
typography:
  display:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(112px, 11vw, 172px)"
    fontWeight: 900
    lineHeight: 0.78
    letterSpacing: "-0.035em"
    fontFeature: "lnum"
    fontVariation: "'wdth' 62"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(44px, 5vw, 64px)"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 70"
  month:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(22px, 2vw, 28px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
    fontVariation: "'wdth' 75"
  title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 80"
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  task:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.08em"
  mono:
    fontFamily: "ui-monospace, SF Mono, Cascadia Mono, Menlo, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.6
rounded:
  check: "5px"
  sm: "6px"
  md: "8px"
  toast: "10px"
  sheet: "14px"
  full: "50%"
spacing:
  row: "12px"
  gap: "16px"
  block: "30px"
  sheet-x: "48px"
  sheet-x-mobile: "20px"
  side: "224px"
  notes-col: "320px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-danger:
    backgroundColor: "{colors.taco-red}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-danger-quiet-hover:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.taco-red}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "9px 12px"
    height: "42px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  chip-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  nav-link:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "36px"
  nav-link-current:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  checkbox:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.check}"
    size: "20px"
  checkbox-checked:
    backgroundColor: "{colors.ink}"
  dialog:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "22px 24px 20px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.toast}"
    padding: "11px 16px"
  fab:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    size: "54px"
---

# Design System: LibretAF

## Overview

**Creative North Star: "El calendario de taco"**

Cada día es una hoja de calendario de taco. La fecha no es un encabezado pequeño sobre una lista gris: es un numeral negro, condensado y enorme que hace de título, cerrado por un filete de 2 px, y la lista del día cuelga debajo como lo escrito en la hoja. Arriba de la hoja va una fila de perforaciones; al cambiar de día, la hoja se arranca por ellas.

El mundo es de papel y tinta. Papel blanco puro (u hoja negra con tinta hueso en oscuro), tinta casi negra y tres grises para lo secundario. No hay tarjetas, ni rellenos de color, ni iconos de estado: el estado se dibuja con la línea. Lo hecho se tacha, lo que dejó un agente lleva una raya doble delante de su nombre y el día completo se tacha con un trazo rojo sobre el numeral. Nada se rotula dos veces.

La densidad es la de una libreta: filas de 12 px separadas por filetes de 1 px, texto a 15–16 px y una sola columna de lectura de 820 px como máximo. El rojo de taco es escaso y siempre significa algo.

**Key Characteristics:**
- Numeral de Archivo a 900 de peso y 62 % de anchura como título de la vista del día.
- El eje de anchura de Archivo hace la jerarquía: 62 % numeral, 70 % títulos de página, 75–80 % meses, marca y diálogos, 100 % interfaz.
- Estado dibujado con línea: tachado, raya doble, trazo sobre el numeral, filetes de 1 y 2 px.
- Rojo de taco reservado a lo atrasado, la prioridad, el domingo y el día completo.
- Plano: papel sobre papel, sombra solo en lo que flota (diálogo, aviso, botón flotante, hoja de acceso).
- Mismo sistema en claro y en oscuro, con `light-dark()` en cada token.

## Colors

Monocromo de papel y tinta con un único rojo de calendario.

Todos los tokens se declaran en `app.css` como `light-dark(claro, oscuro)` sobre `:root`; en la cabecera, la clave sin sufijo es el valor claro y la clave `-dark` su pareja oscura.

### Primary
- **Rojo de taco** (`taco-red` / `taco-red-dark`): el rojo de los domingos del taco. Marca las tareas vencidas (fecha y título de grupo «Vencidas»), el contador de «Hoy» en la barra lateral cuando hay atrasadas, la etiqueta «Prioridad», el numeral y el mes del domingo, el trazo que tacha el numeral del día completo y el «AF» de la marca. Fuera del mundo del taco solo aparece como señal funcional: error de formulario, aviso de sin conexión y botón de borrar.
- **Lavado rojo** (`red-wash` / `red-wash-dark`): solo el fondo del botón de borrar discreto al pasar por encima.

### Neutral
- **Papel** (`paper` / `paper-dark`): la hoja, los campos, los diálogos.
- **Papel de la columna** (`paper-2` / `paper-2-dark`): la columna de notas rápidas y los bloques de código.
- **Mesa** (`canvas` / `canvas-dark`): el fondo que hay detrás de la hoja en la pantalla de acceso y el color de los agujeros de la perforación.
- **Tinta** (`ink` / `ink-dark`): texto, filetes de 2 px, checks marcados, botón principal, chip pulsado, aviso y foco.
- **Tinta segunda** (`ink-2` / `ink-2-dark`): día de la semana, detalle de tarea, metadatos, navegación en reposo.
- **Tinta tercera** (`ink-3` / `ink-3-dark`): contadores, pistas, placeholders, títulos de grupo y lo ya tachado.
- **Filete** (`rule` / `rule-dark`): las líneas de 1 px entre filas.
- **Filete fuerte** (`rule-2` / `rule-2-dark`): bordes de campos, botones, chips y la perforación de la hoja del día.
- **Roce** (`hover` / `hover-dark`): fondo de hover y del enlace de navegación actual.
- **Tinta fresca** (`fresh` / `fresh-dark`): fondo amarillento de 2,4 s en la fila que acaba de escribir un agente.

### Named Rules
**The Domingo Rule.** El rojo de taco solo marca lo atrasado, la prioridad, el domingo y el día completo (más la marca y las señales funcionales de error, sin conexión y borrar). Nunca decora, nunca rellena una superficie y nunca colorea un enlace o un botón normal.

**The Papel y Tinta Rule.** No hay más color que el rojo. Lo secundario se resuelve con `ink-2` e `ink-3`, no con tonos nuevos.

## Typography

**Display Font:** Archivo variable (con ui-sans-serif, system-ui), autoalojada con pesos 100–900 y anchura 62–125 %
**Body Font:** Archivo, la misma familia a anchura normal
**Label/Mono Font:** ui-monospace del sistema, solo para claves de API, rutas y código

**Character:** Una sola familia que cambia de anchura en lugar de cambiar de letra. Comprimida y pesada parece la imprenta de un taco; a anchura normal es una interfaz sobria.

### Hierarchy
- **Display / numeral** (900, 62 % de anchura, clamp(112px, 11vw, 172px), 0.78): el número del día. 132 px en la hoja de acceso, 112 px en móvil y 52 px en las cabeceras de día de «Próximas». Cifras de caja alta (`lining-nums`).
- **Headline / título de página** (900, 70 %, clamp(44px, 5vw, 64px), 0.9): «Próximas», «Sin fecha», «Notas», «Claves y ajustes».
- **Mes** (800, 75 %, mayúsculas, 0.02em, clamp(22px, 2vw, 28px)): junto al numeral; 24 px en acceso, 20 px en móvil, 15 px en «Próximas».
- **Title** (800, 80 %, 22 px, -0.01em): títulos de diálogo; la marca va a 19 px y el título de acceso a 26 px con la misma anchura. Los títulos de bloque de ajustes, a 750 y 85 %, 20 px.
- **Contador** (700, 75 %, 30 px, cifras tabulares): «2/7» sobre «hechas».
- **Body** (400, 15 px, 1.5): interfaz general. Las tareas van a 16 px y 1.4; las notas a 14,5 px y 1.45. Párrafos a 34–64ch.
- **Label** (700, 12 px, 0.08em, mayúsculas, `ink-3`): títulos de grupo («Vencidas», «Hechas») y de columna («Notas rápidas»), y cabeceras de la tabla de rutas.
- **Meta** (12–13,5 px, `ink-2` o `ink-3`, cifras tabulares): fechas, autor, «semana 50 · día 345 · quedan 20».

### Named Rules
**The Anchura Rule.** La jerarquía se hace con el eje `wdth` y el peso, nunca con otra familia. Cuanto más importante y más del taco, más estrecho: 62 % el numeral, 70 % las páginas, 75–85 % meses, marca, diálogos y bloques, 100 % todo lo demás.

**The Un Solo Numeral Rule.** El numeral gigante es el título de la vista del día y de la hoja de acceso. En las demás vistas solo aparece pequeño (52 px) como cabecera de cada día.

## Layout

Escritorio a tres columnas: barra lateral de 224 px, hoja central fluida y columna de notas de 320 px, cada una separada por un filete de 1 px. La barra y la columna de notas son `sticky` a toda la altura. La hoja tiene 820 px de máximo, centrada, con 26 px arriba, 48 px a los lados y 96 px abajo. En la vista Notas desaparece la columna de notas.

- **≤1180 px:** se oculta la columna de notas; quedan barra y hoja.
- **≤760 px:** se oculta la barra lateral; la hoja va a 20 px de margen; aparecen pestañas fijas abajo (58 px, papel al 94 % con desenfoque de 12 px) y un botón + flotante; las tareas pasan los metadatos debajo del título; los diálogos salen desde abajo como hoja.

El ritmo es de libreta: filas de 12 px de relleno vertical, separaciones de grupo de 26–34 px, bloques de ajustes de 30 px. El bloque de fecha se cierra con un filete de tinta de 2 px; las cabeceras de día de «Próximas» con uno de 1,5 px.

## Elevation & Depth

Plano por defecto: la profundidad la dan los filetes y el cambio de papel (`paper`, `paper-2`, `canvas`), no las sombras. Solo lo que flota sobre la hoja lleva sombra, siempre larga, difusa y hacia abajo.

### Shadow Vocabulary
- **Hoja de acceso** (`box-shadow: 0 1px 0 var(--rule-2), 0 30px 60px -40px rgb(0 0 0 / 0.35)`): la hoja suelta sobre la mesa.
- **Diálogo** (`box-shadow: 0 0 0 1px var(--rule-2), 0 24px 70px -20px rgb(0 0 0 / 0.4)`), con velo `rgb(10 10 10 / 0.36)`.
- **Aviso** (`box-shadow: 0 12px 30px -12px rgb(0 0 0 / 0.4)`).
- **Botón flotante** (`box-shadow: 0 10px 24px -8px rgb(0 0 0 / 0.45)`).
- **Segmento pulsado** (`box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 0 0 1px var(--rule)`): la pestaña activa de «Entrar / Crear cuenta».

### Named Rules
**The Hoja Plana Rule.** Nada que viva dentro de la hoja tiene sombra. Las filas, las notas y los bloques se separan con filetes de 1 px.

## Shapes

Esquinas suaves y pequeñas en la interfaz (8 px en botones, campos y chips; 6 px en navegación y segmentos; 5 px en el check) y 14 px para lo que es una hoja entera (acceso y diálogos; 16 px arriba en la hoja de diálogo móvil). El único círculo es el botón flotante. La forma propia del mundo es la perforación: una fila de semicírculos de 4 px cada 16 px arriba de la hoja, dibujada con `radial-gradient` (color `rule-2` en la hoja del día, `canvas` en la hoja de acceso). Las líneas son la otra forma: filetes de 1 px, cierres de 2 px y la raya doble del agente.

## Components

### Buttons
Sobrios y táctiles: se aprietan un 2 % al pulsar.
- **Shape:** esquinas suaves (8 px), 40 px de alto, 16 px de relleno lateral, 600 a 14 px.
- **Primary:** tinta sobre papel invertido; en hover, tinta al 86 % mezclada con papel.
- **Secundario:** papel con borde `rule-2`; hover a `hover`.
- **Ghost / icono:** sin borde ni fondo; los botones de icono son de 36 px y van en `ink-2`, pasan a `ink` en hover.
- **Danger:** rojo de taco con texto blanco, solo para confirmar un borrado. **Danger discreto:** `ink-2` sin borde, y en hover lavado rojo con texto rojo.
- **Variantes de tamaño:** pequeño de 32 px; ancho de 46 px a todo el ancho (acceso).

### Chips
- **Style:** 36 px, borde `rule-2`, esquinas de 8 px, 550 a 14 px. Se usan para elegir fecha en el diálogo de tarea.
- **State:** pulsado (`aria-pressed`) en tinta invertida.

### Inputs / Fields
- **Style:** 42 px, borde `rule-2` de 1 px, esquinas de 8 px, papel; etiquetas a 13 px, 600, `ink-2`.
- **Focus:** el borde pasa a tinta y se dobla con `box-shadow: 0 0 0 1px var(--ink)`; sin halo de color.
- **Error:** texto rojo de 14 px debajo del formulario.
- **Añadir tarea:** campo sin borde de 52 px a 16 px, con el + en `ink-3` que pasa a tinta al enfocar; la fila se cierra con un filete de 1 px. Un «!» al final marca la prioridad.

### Checkbox
Un cuadrado de tinta que se rellena: 20 px, borde de 1,5 px de tinta, esquinas de 5 px. Marcado, fondo de tinta y una palomita de papel que crece de 0 a 1 en 200 ms (sin animación con reduced-motion).

### Navigation
- **Barra lateral:** marca «LibretAF» a 19 px con «AF» en rojo; enlaces de 36 px a 14,5 px en `ink-2` con contador tabular a la derecha; el actual, fondo `hover`, tinta y 650. El contador de «Hoy» va en rojo si hay vencidas. Separadores de 1 px.
- **Móvil:** pestañas fijas abajo a 12,5 px; la actual en tinta y 750, sin pastilla ni subrayado.

### Fila de tarea
Check, título y metadatos en una rejilla de tres columnas, filete de 1 px debajo. Metadatos a 12,5 px: «Prioridad» en rojo 650, fecha vencida en rojo 600 y la firma del agente. Hecha: título tachado en `ink-3` con trazo de 1,5 px y metadatos al 60 %. Al arrastrar, una línea de tinta de 2 px marca dónde cae.

### Raya doble del agente (signature)
Lo que escribe un agente se firma con dos rayas horizontales (14 × 5 px, bordes superior e inferior de 1,5 px en `currentColor`) delante de su nombre, en el color de los metadatos y con un máximo de 16ch. La misma raya precede el nombre de cada clave de API en ajustes, porque una clave es un agente. Cuando un agente añade o cambia algo en directo, la fila se ilumina con `fresh` durante 2,4 s y sale un aviso.

### Bloque de fecha y perforación (signature)
Perforación arriba, numeral a la izquierda con mes y día de la semana, línea fina de semana y día del año, y a la derecha el contador «2/7 hechas» con las flechas de día. Lo cierra un filete de tinta de 2 px. En domingo, numeral y mes en rojo. Con el día completo, un trazo rojo de 0,05em, girado -5°, tacha el numeral creciendo de izquierda a derecha en 520 ms.

### El arranque de la hoja (signature)
Al cambiar de día, una view transition con nombre `sheet` arranca la hoja: la vieja gira desde la esquina superior izquierda (origen 8 % 0), se inclina -1,5° y sale hacia arriba a -9° desvaneciéndose en 520 ms con `cubic-bezier(0.5, 0, 0.75, 0)`; la nueva ya está debajo. Hacia atrás, la hoja vuelve desde arriba a su sitio en 460 ms con `ease-out` del sistema. Con reduced-motion no hay transición.

### Diálogos y aviso
Diálogo de papel de 520 px (420 px el pequeño), esquinas de 14 px, título de 22 px a 80 % y una línea de procedencia («La añadió Organizador hace 5 min»). Entra subiendo 8 px desde 0,98 en 260 ms. El aviso es una pastilla de tinta abajo en el centro que sube 8 px.

### Columna de notas
Papel segundo, título de columna en etiqueta, campo de nota rápida y notas separadas por filetes, recortadas a 4 líneas, con «Fijada» en tinta 650 y la raya del agente en sus metadatos.

## Do's and Don'ts

### Do:
- **Do** usar el numeral de Archivo a 900 y 62 % de anchura como título de la vista del día, cerrado por un filete de tinta de 2 px.
- **Do** dibujar el estado con línea: tachado para lo hecho, raya doble para lo del agente, trazo rojo sobre el numeral para el día completo.
- **Do** separar filas y bloques con filetes de 1 px (`rule`) en lugar de tarjetas o sombras.
- **Do** declarar cada color nuevo como `light-dark()` en `:root` para que el modo oscuro sea el mismo sistema.
- **Do** quitar el arranque de la hoja, el trazo del numeral y la entrada de diálogos con `prefers-reduced-motion`.
- **Do** usar el eje de anchura para la jerarquía (62 / 70 / 75–85 / 100 %).

### Don't:
- **Don't** usar el rojo de taco fuera de lo atrasado, la prioridad, el domingo, el día completo, la marca y las señales de error, sin conexión y borrar.
- **Don't** meter tareas o notas en tarjetas con sombra ni fondos de color.
- **Don't** rotular dos veces un estado: si algo está tachado o firmado con la raya doble, no lleva además una etiqueta o un icono que diga lo mismo.
- **Don't** añadir otra familia tipográfica para títulos; la jerarquía sale de Archivo.
- **Don't** poner un encabezado «Hoy» pequeño sobre una lista gris en lugar del numeral.
