---
version: 1
slug: "src-today-cassettelabel-tsx"
primary_target: "src/today/CassetteLabel.tsx"
related_targets: ["src/styles/casete.css"]
---

# Superficie: diseño «Curso en casete» (toda la app, elegido en Configuración → Diseño)

Modo: Operate. Mismo usuario y escena que el diseño clásico. Piel alternativa: mismos datos y acciones. Hoy tiene su propio componente (la carátula con lado A y lado B); el resto de la app cambia por CSS.

## Direction contract

THESIS: El día de estudio como la carátula de un casete de curso de idiomas: lado A la mañana, lado B la tarde, cada tarea una pista. Rechaza la lista de tareas gris con un acento.

OWN-WORLD: Cuerpo grafito #1e2127 en la barra y el marco; el contenido va sobre la «etiqueta» clara #eef0f2 con tinta #15171c. El color lo ponen solo las cinco franjas, que son los colores por actividad; sin rampa de grises más allá de la tinta atenuada #4a4f5a. Barlow Condensed en mayúsculas para títulos, números grandes y pestañas; Barlow para el texto. Esquinas de 6 px, sin sombras duras.

STORY: Abrís Hoy y ves la carátula del día: las cinco franjas arriba y la fecha grande; dos columnas, lado A y lado B, con las pistas en orden de hora. La pista elegida se abre en su lugar, en negro, con el avance en números grandes y el botón para seguir. Al terminar, su franja queda llena y atenuada.

FIRST VIEWPORT: Barra superior grafito con InglesGuide, pestañas en mayúsculas condensadas con subrayado amarillo de etiqueta y el cronómetro. Debajo, la etiqueta clara enmarcada por el grafito: a la izquierda la carátula (franjas, fecha, lado A | lado B) y a la derecha la semana, tarea rápida y tiempo de hoy en paneles grafito. Acción principal: el botón de la pista abierta.

FORM: Carátula de casete de curso de idiomas, candidato 4 de mi lista (asignado por la ronda); seed:8cebb453fcd7adeb. Raises: compromiso total de paleta (de ikeda-datamatics); una sola geometría, la franja, para actividad y avance (de aww2-zoo-gardens-guide-map); la grilla de la lista de pistas como grilla de la app (de crouwel-grid-specimen). Movimiento firma: la franja de cada pista es su barra de avance y se llena al progresar; se repite en la cola del reproductor (la lista de pistas real) y en Rutina (cada día una carátula chica).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
