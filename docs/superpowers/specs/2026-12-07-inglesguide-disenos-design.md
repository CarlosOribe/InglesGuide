# InglesGuide · Diseños de interfaz a elección (diseño)

Estado: pendiente de aprobación. La idea es del usuario. Eligió dos diseños nuevos en la página de impeccable: **Tablero de salidas** y **Curso en casete**. El detalle lo propone el agente.

## Intención
Poder cambiar la apariencia completa de la app desde Configuración, entre tres diseños:
- **Clásico:** el de hoy, con el estante de lomos.
- **Tablero de salidas.**
- **Curso en casete.**

Cambiar de diseño cambia solo el aspecto. Las tareas, el progreso, las notas y los botones hacen lo mismo en los tres.

## Configuración → Diseño
- Tres opciones con una miniatura de cada una. El cambio es inmediato y se recuerda.
- Las opciones del estante (lomos, grosor, mueble, pared, adornos) aparecen solo con Clásico, porque los otros diseños no tienen estante.
- El botón de tema claro/oscuro también queda solo para Clásico. Los dos diseños nuevos tienen una sola paleta, pensada para usarse de día y de noche.
- Se respetan en los tres los colores por actividad que elegiste, Animaciones reducidas y el papel del PDF.

## Diseño 1: Tablero de salidas
Inspirado en el tablero de un aeropuerto y la tarjeta de embarque.
- **Paleta:** barra y fondo azul noche (#14233b), el tablero negro y letras amarillas (#ffd23f). Un solo color de alerta (naranja #ff6a3d), que se usa solo para «Atrasada».
- **Letra:** Public Sans para la interfaz, y JetBrains Mono para horas, páginas y minutos. Las dos se guardan dentro de la app y funcionan sin internet.
- **Hoy:**
  - Las tareas del día forman un tablero, una fila por tarea, con estas columnas: **hora**, **tarea**, **puerta** (la actividad con su color) y **estado**.
  - Estados: *A horario*, *Embarcando* (la que toca ahora o la seleccionada), *Atrasada* (pasó su hora y no está hecha) y *Hecha* (queda arriba, atenuada).
  - La tarea seleccionada se abre debajo como **tarjeta de embarque**, dividida por líneas punteadas en: tarea, página o minuto, total, y el botón principal («Continuar leyendo», «Escuchar», etc.).
  - Al marcar una tarea como hecha, su fila se mueve a su nuevo lugar en vez de desaparecer y volver a aparecer. Con Animaciones reducidas cambia de lugar sin moverse.
- **Resto de la app:** pestañas con subrayado amarillo, paneles en azul más oscuro y tablas con cifras en mono. En Rutina, cada día es un mini tablero. La cola del reproductor y la Biblioteca usan filas del mismo estilo.
- **Para leer cómodo:** el amarillo se usa solo en el tablero y en los números. Los textos largos (notas, transcripción) van en blanco suave, no en amarillo.

## Diseño 2: Curso en casete
Inspirado en las carátulas de los casetes de cursos de idiomas.
- **Paleta:** cuerpo grafito (#1e2127) para la barra y el fondo, y la «etiqueta» clara (#eef0f2) donde está el contenido. El color lo ponen solo las cinco franjas, que son tus colores por actividad, sin rampa de grises.
- **Letra:** Barlow Condensed en mayúsculas para títulos y números grandes, y Barlow para el texto. También se guardan dentro de la app.
- **Hoy:**
  - Es la carátula del casete: arriba las cinco franjas de color y la fecha en grande.
  - Debajo hay dos columnas: **Lado A · mañana** (antes de las 13:00) y **Lado B · tarde**. Las tareas sin hora van al final del lado B.
  - Cada tarea es una **pista** con número, título, hora y una franja de su color que también muestra su avance.
  - La pista seleccionada se abre en su lugar, en negro, con el progreso en números grandes («p. 29 / 120», «03:14») y el botón principal.
- **Resto de la app:** las listas siguen la grilla de la lista de pistas (número, título, dato, duración). En Rutina, cada día es una carátula chica. La cola del reproductor es la lista de pistas real del audio.

## Etapas
1. **Selector y Tablero de salidas.** Configuración → Diseño, con la base para alternar diseños, y el Tablero completo en todas las pantallas.
2. **Curso en casete.** El segundo diseño en todas las pantallas.
3. **Revisión final.** Una revisión de diseño independiente de los dos y la documentación del sistema de diseño (DESIGN.md).

Cada etapa se prueba y se corrige antes de pasar a la siguiente.

## No-objetivos
- Versión clara de los diseños nuevos.
- Mezclar partes de distintos diseños, por ejemplo el tablero con la letra del casete.
- Diseños hechos por el usuario o importados.

## Enfoques
- **Elegido:** un atributo `data-design` en la raíz con un archivo CSS por diseño, que cambia los tokens y los componentes. En Hoy, cada diseño tiene su propio componente (estante, tablero o carátula), con los mismos datos y las mismas acciones. Las demás pantallas cambian solo con CSS.
- **Descartado:** solo cambiar colores y letra. Los diseños se parecerían demasiado, y elegiste que cambie toda la app.
