---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/today/TodayView.tsx","src/routine/RoutineView.tsx","src/library/LibraryView.tsx","src/pdf/PdfReader.tsx","src/player/PlayerView.tsx"]
---

# Superficie: la app completa (shell + Hoy, Rutina, Biblioteca, Lector PDF, Reproductor)

Modo: Operate. Usuario único, sesiones mixtas (bloque largo en escritorio + repasos cortos con ventana chica). Escena: escritorio en casa, de día y de noche, leyendo PDFs de páginas blancas durante 30–90 min → tema claro, fondo blanco como la página del libro.

Tarea principal: abrir la app, ver qué toca hoy y entrar al recurso exacto en un clic; marcar hecho; mantener la racha.

## Direction contract

THESIS: El estudio diario como una colección de lecturas graduadas: cada tipo de actividad tiene su color de lomo y Hoy es un estante. Rechaza la lista de tareas gris con un acento azul.

OWN-WORLD: Fondo blanco, tinta azul marino #16243b, neutros tintados de marino. Colores de lomo por actividad, planos y saturados: PDF rojo, Audio azul, Video violeta, Anki amarillo (texto marino), Libre verde. Figtree autoalojada, una sola familia, pesos 400–900, cifras tabulares. Bordes rectos de 3–6 px, sombras suaves con desplazamiento, sin sombras duras. Iconos lucide en un solo trazo.

STORY: Ves el estante de hoy, la tarea siguiente ya está sacada del estante como una tapa con su progreso grande (p. 29 / 120, 03:14); empezás en un clic; al terminar, el lomo vuelve al estante atenuado y la semana se llena.

FIRST VIEWPORT: Barra superior blanca (logo de tres lomos, pestañas Hoy · Rutina · Biblioteca, cronómetro a la derecha). Columna principal: título con la fecha y una línea de estado; debajo el estante: lomos verticales de color con número de orden, título vertical y hora; la tarea seleccionada sale del estante como tapa con banda superior de su color, progreso a escala grande y botón principal. Columna derecha de 360 px: semana Lun–Dom con barras de cumplimiento, tarea rápida, tiempo de hoy por actividad. Acción principal: el botón de la tapa.

FORM: Lecturas graduadas (Oxford Bookworms / Penguin Readers), primera opción de mi lista ordenada (IMPECCABLE’S PICK), seed: seed:3f43ea6ca7c95107. Movimiento firma: el estante de lomos con la tapa que sale; se repite en la cola del reproductor (episodios como lomos) y en la vista semanal de Rutina (cada día un mini estante). En ventana chica los lomos se acuestan y se apilan como libros.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
