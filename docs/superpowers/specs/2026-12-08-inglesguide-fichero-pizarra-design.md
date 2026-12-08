# InglesGuide · Diseños Fichero y Pizarra (diseño)

Estado: aprobado por el usuario el 2026-12-08. Eligió los dos de la galería (`inglesguide/.impeccable/mocks/decision/galeria.html`; bocetos `assigned.html` y `pizarra.html`).

## Intención
Sumar dos diseños más a Configuración → Diseño (hoy: Clásico, Tablero de salidas, Curso en casete). Como antes, cambian toda la app solo en aspecto; datos y acciones iguales.

## Diseño 4: El fichero
Caja metálica de fichas con separadores de cartulina.
- **Paleta:** riel lateral verde esmaltado (#3d4a40), fichas blancas (#fcfcfa) con renglón azul (#d9e5f1). Rojo (#d63a2c) reservado solo para la tarea en curso y su botón.
- **Pestañas:** cada ficha lleva una pestaña del color de su actividad (los colores por actividad del usuario).
- **Hoy:** arriba la ficha «Ahora» grande, línea roja superior, título, progreso y botón principal. Debajo el resto de fichas en grilla fija: hora, casilla, título + tipo, progreso, botón. Mismos datos en el mismo lugar en todas.
- **Resto de la app:** listas como fichas con pestaña; paneles blancos sobre fondo gris verdoso.

## Diseño 5: Pizarra de aula
- **Paleta:** pizarra verde (#2a4236 → #3c5a4a), marco de madera (#b88c5c), tiza blanca y amarillo tiza (#f4d35e) solo para la tarea actual y su botón.
- **Letra:** Kalam (tiza) solo en títulos y números grandes; Atkinson Hyperlegible para tareas, notas y botones.
- **Idioma:** lo escrito con tiza (fecha del día, títulos de sección como «This week») va en inglés; el resto de la app en español.
- **Hoy:** lista numerada escrita en la pizarra; la tarea actual encerrada en un trazo amarillo con progreso grande y botón; las hechas, tachadas. A la derecha, semana y tiempo de hoy.
- **Colores por actividad:** los del usuario, en los números de cada tarea.

## Reglas (iguales a los diseños anteriores)
- Una sola paleta por diseño, sin tema claro/oscuro; las opciones del estante solo con Clásico.
- Letras guardadas dentro de la app (funcionan sin internet).
- Respeta Animaciones reducidas y el papel del PDF.

## Enfoques
- **Elegido:** el mismo de Tablero y Casete: valor nuevo en `data-design`, un CSS por diseño (`src/styles/fichero.css`, `pizarra.css`) y un componente de Hoy propio por diseño con los mismos datos y acciones.
- **Descartado:** solo cambiar colores sobre un diseño existente; no tendría las fichas ni la pizarra.

## Etapas
1. El Fichero, en todas las pantallas.
2. La Pizarra, en todas las pantallas.
3. Revisión final de los cuatro diseños (impeccable-finish-reviewer) y DESIGN.md. Reemplaza la etapa 3 del plan anterior.

Cada etapa se prueba y se corrige antes de la siguiente.

## No-objetivos
- Versión clara/oscura de estos diseños.
- Traducir toda la interfaz al inglés.
