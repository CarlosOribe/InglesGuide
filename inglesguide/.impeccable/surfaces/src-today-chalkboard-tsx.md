---
version: 1
slug: "src-today-chalkboard-tsx"
primary_target: "src/today/ChalkBoard.tsx"
related_targets: ["src/styles/pizarra.css"]
---

# Superficie: diseño «Pizarra de aula» (toda la app, elegido en Configuración → Diseño)

Modo: Operate. Mismo usuario y escena que el diseño clásico. Piel alternativa: mismos datos y acciones. Hoy tiene su propio componente (la lista escrita en la pizarra); el resto de la app cambia por CSS.

## Direction contract

THESIS: El día de estudio escrito en la pizarra del aula, como lo dejaría el profesor al empezar la clase: la fecha en inglés y la lista numerada. Rechaza el tablero de tareas genérico en modo oscuro.

OWN-WORLD: Pizarra verde #2a4236 → #3c5a4a con marco de madera #b88c5c; tiza #eef0e6 y tiza atenuada #c9d6cc. Amarillo tiza #f4d35e solo para encerrar la tarea actual y su botón. Kalam (tiza) solo en la fecha, títulos y números grandes; Atkinson Hyperlegible Next en tareas, notas y botones. Los números de cada tarea con el color de su actividad, aclarado para leerse sobre verde. Lo escrito con tiza va en inglés (fecha, «This week», «Time today»); lo demás, en español.

STORY: Abrís Hoy y la pizarra ya tiene la fecha escrita en inglés y la lista del día numerada. La tarea actual está encerrada con un trazo amarillo, con el avance en grande y el botón para seguir. Las hechas quedan tachadas con tiza.

FIRST VIEWPORT: Barra de madera oscura arriba con InglesGuide en tiza, las secciones y el cronómetro. Debajo, la pizarra enmarcada: a la izquierda la fecha y la lista; a la derecha «This week» y el tiempo de hoy. Acción principal: el botón amarillo de la tarea encerrada.

FORM: Pizarra de aula, boceto propuesto el 2026-12-08 (`mocks/decision/pizarra.html`) y elegido por el usuario; seed: none (pinned). Movimiento firma: el trazo amarillo que encierra lo actual se repite en el episodio que suena en la cola del reproductor.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
