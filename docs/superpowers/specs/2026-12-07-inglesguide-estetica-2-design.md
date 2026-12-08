# InglesGuide · Estética, segunda tanda (diseño)

Estado: pendiente de aprobación. El usuario eligió tres mejoras; el detalle y el orden los propone el agente.

## Intención
Que el estante se sienta más como un mueble real y que leer un PDF sea cómodo a cualquier hora.

## Etapa 1: lomos con grosor real
- En **Hoy**, el ancho de cada lomo depende del tamaño de lo que abre:
  - **PDF:** cuántas páginas tiene.
  - **Audio o video:** cuánto dura.
  - **Lista o estante:** cuántos elementos tiene.
  - **Anki, libre o una sección:** el grosor de hoy.
- La escala es suave (logarítmica) y tiene un mínimo y un máximo. Así el título siempre se lee, y un PDF de 200 páginas no ocupa medio estante.
- Configuración → Lomos: **«Grosor según el tamaño»**, encendido de inicio. Apagado, todos iguales, como hoy.
- Con la ventana angosta (libros acostados), el grosor pasa a ser el alto del libro.

## Etapa 2: lectura cómoda del PDF
- En el lector, un selector de papel: **Normal**, **Sepia** (crema, más cálido) y **Noche** (página oscura con letra clara).
- Noche invierte los colores de la página, pero gira el tono para que las fotos y dibujos no queden con colores raros. Tus subrayados y notas mantienen su color.
- Se recuerda el último modo, y también se elige en Configuración → Lector.

## Etapa 3: fondo y estante
- Configuración → **Estante**:
  - **Madera** (clara u oscura), **metal** o **liso**, que es el de hoy.
  - **Pared:** lisa, papel con textura suave o ladrillo.
  - **Sujetalibros** a los costados de los libros (sí o no).
  - **Adornos** en los huecos libres del estante, como una planta, una taza o una pila de libros acostados. Solo aparecen si sobra lugar, y no se pueden tocar.
- Todo se dibuja con CSS y SVG, sin imágenes descargadas. Funciona en tema claro y oscuro.
- Se ve igual en la vista previa de Configuración.

## Reglas
- Todo respeta Animaciones reducidas y los colores por actividad que ya elegiste.
- Nada cambia lo que hace un botón: es solo aspecto.

## No-objetivos
- Fondos con foto propia.
- Adornos que se puedan arrastrar o ubicar a mano.
- Modos de papel en las notas (solo el PDF).
