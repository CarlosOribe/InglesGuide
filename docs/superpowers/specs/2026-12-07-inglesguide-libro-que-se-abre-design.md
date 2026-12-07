# InglesGuide · Configuración, parte 3: el libro sale del estante y se abre (diseño)

Estado: pendiente de aprobación. La idea es del usuario; el detalle de la animación lo propone el agente.

## Intención
Que elegir una tarea se sienta como sacar un libro del estante: sale, gira hacia ti y se abre en la página donde está tu avance.

## Qué se construye
Al hacer clic en un lomo de **Hoy**, en unos 0,8 segundos:
1. **Sale** (0–0,25 s): el libro sube desde su lugar, como si lo sacaras tirando del lomo.
2. **Gira** (0,25–0,5 s): da media vuelta hacia ti y muestra la **tapa**: el color de la actividad, su ícono y el título grande.
3. **Se abre** (0,5–0,8 s): la tapa se abre hacia la izquierda, como un libro de verdad, y deja ver por dentro lo de siempre: el progreso, «Continuar leyendo» y «Hecha».

La tapa es la misma pieza donde la parte 4 va a poner la portada (la primera página del PDF o un cuadro del video).

## Reglas
- **Solo se anima cuando eliges un libro.** Al entrar a Hoy, la tarea seleccionada ya aparece abierta, para que la animación no se repita cada vez que vuelves a la pestaña.
- **Respeta Configuración → Animaciones.** Con *Reducidas*, o con *Según el sistema* si el escritorio pide reducir movimiento, el libro aparece abierto directamente, como hoy pero sin el deslizamiento.
- **No bloquea nada.** Si haces clic en «Continuar leyendo» o en otro lomo durante la animación, funciona igual. La tapa no intercepta clics.
- Con la ventana angosta (los libros acostados), se usa una versión corta: el libro sale y se abre, sin el giro.

## No-objetivos
- Animar el libro anterior volviendo al estante: simplemente vuelve a su lugar, como hoy.
- Sonido de página.
- Animar los estantes de la Biblioteca o del reproductor.

## Enfoques
- **Elegido:** CSS 3D puro (`perspective`, `rotateY`, `backface-visibility`), con una capa de tapa sobre la tarjeta actual. No se agrega ninguna librería y la estructura de la tarjeta no cambia.
- **Descartado:** una librería de animación (Framer Motion). Suma peso y una dependencia para algo que CSS resuelve. Además WebKitGTK maneja bien las transformaciones 3D.
