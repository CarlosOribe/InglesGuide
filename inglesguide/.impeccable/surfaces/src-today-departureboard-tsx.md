---
version: 1
slug: "src-today-departureboard-tsx"
primary_target: "src/today/DepartureBoard.tsx"
related_targets: ["src/styles/salidas.css","src/settings/SettingsView.tsx"]
---

# Superficie: diseño «Tablero de salidas» (toda la app, elegido en Configuración → Diseño)

Modo: Operate. Mismo usuario y escena que el diseño clásico: escritorio en casa, de día y de noche, sesiones de 30–90 min más repasos cortos. Es una piel alternativa: mismos datos, mismas acciones; cambia solo el aspecto. Hoy tiene su propio componente (tablero + tarjeta de embarque); el resto de la app cambia por CSS.

## Direction contract

THESIS: El día de estudio como el tablero de salidas de un aeropuerto: cada tarea es un vuelo con hora y puerta, y la que toca está embarcando. Rechaza la lista de tareas gris con casillas.

OWN-WORLD: Azul noche #14233b de base y barra, tablero negro #0b0d10 con letras amarillas #ffd23f solo en filas del tablero y cifras; texto largo en blanco suave #e8ecf2. Naranja #ff6a3d reservado para «Atrasada». La puerta de cada vuelo es la actividad con su color de lomo. Public Sans para interfaz, JetBrains Mono para horas, páginas y minutos (medición, no disfraz). Tarjeta de embarque clara #f4f5f7 con segmentos separados por línea punteada. Bordes 4–10 px, sin sombras duras.

STORY: Abrís Hoy y ves el tablero ordenado: lo hecho arriba atenuado, luego lo que sigue por hora; la tarea que toca está «Embarcando» y abajo su tarjeta de embarque muestra la página o el minuto y el botón para seguir. Al marcarla hecha, la fila sube a su lugar y la siguiente pasa a embarcar.

FIRST VIEWPORT: Barra superior azul noche con InglesGuide, pestañas con subrayado amarillo y el cronómetro en mono amarillo a la derecha. Columna principal: fecha grande y línea de estado; el tablero negro a todo el ancho con columnas Hora · Tarea · Puerta · Estado; debajo la tarjeta de embarque segmentada con el botón principal en el color de la actividad. Columna derecha 21rem: semana, tarea rápida y tiempo de hoy en paneles azul oscuro. Acción principal: el botón de la tarjeta de embarque.

FORM: Tablero de salidas y tarjeta de embarque (catálogo vernacular-ephemera-boarding-pass-and-gate-board), desafiante competitivo elegido por el usuario en la ronda 1; seed:8cebb453fcd7adeb. Movimiento firma: la fila que cambia de estado se desplaza a su nuevo lugar conservando su identidad (FLIP), sin desaparecer; con Animaciones reducidas cambia de lugar al instante. Se repite en Rutina (cada día un mini tablero) y en la cola del reproductor.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
