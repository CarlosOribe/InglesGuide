---
version: 1
slug: "src-today-filecards-tsx"
primary_target: "src/today/FileCards.tsx"
related_targets: ["src/styles/fichero.css"]
---

# Superficie: diseño «El fichero» (toda la app, elegido en Configuración → Diseño)

Modo: Operate. Mismo usuario y escena que el diseño clásico. Piel alternativa: mismos datos y acciones. Hoy tiene su propio componente (la ficha «Ahora» y las fichas del día); el resto de la app cambia por CSS.

## Direction contract

THESIS: Cada tarea es una ficha de una caja metálica y cada actividad tiene su separador de cartulina de color. Rechaza la lista de tareas común con puntitos de color.

OWN-WORLD: Riel lateral de esmalte verde gris #3d4a40; fichas blancas #fcfcfa con renglón azul #d9e5f1 sobre fondo #e9ece6; tinta #1f2a22, atenuada #5b675e. Pestañas de cartulina con los colores por actividad del usuario. El rojo #d63a2c es solo la línea superior de la ficha en curso y su botón. Atkinson Hyperlegible Next en todo. Esquinas de 3 px en fichas, sombra corta de papel apoyado.

STORY: Abrís Hoy y la ficha en curso está arriba, grande, con su línea roja y renglones, el avance y el botón para seguir. Debajo, las demás fichas en orden de hora, cada una con su pestaña de color asomando; las hechas quedan al fondo, apagadas.

FIRST VIEWPORT: Riel verde a la izquierda con InglesGuide, las secciones (la actual en blanco) y el cronómetro abajo. En el centro la fecha, la ficha «Ahora» y la lista de fichas; a la derecha la semana, la tarea rápida y el tiempo de hoy. Acción principal: el botón rojo de la ficha Ahora.

FORM: Caja de fichas con separadores (opción «assigned» de la ronda del 2026-12-06, payload.json); seed: none (pinned), elegida por el usuario en la galería. Raises: el rojo reservado para lo accionable ahora (de challenger-warm-app); cada ficha lleva los mismos datos en el mismo lugar (de challenger-character-catalog); el progreso en la misma posición y escala en todas las fichas (de challenger-botanical). Movimiento firma: la pestaña de color de cada ficha se repite en Rutina, Biblioteca y la cola del reproductor.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
