# InglesGuide · Configuración estética (diseño)

Estado: pendiente de aprobación del usuario. Lo que el usuario eligió: tres estilos de lomo nuevos (encuadernado clásico, tela o cuero, minimalista), colores por actividad y animaciones. El resto son propuestas del agente.

## Intención
Que la app se pueda ajustar al gusto de cada uno sin perder el sistema «Lecturas graduadas»: se elige entre estilos y colores, y la estructura de la app no cambia.

## Qué se construye
Una pestaña nueva, **Configuración**, al final de la barra principal, con tres secciones. Cada cambio se aplica al instante y se guarda solo, sin botón «Guardar».

### 1. Lomos
Cuatro tarjetas para elegir. Cada una muestra tres lomos de ejemplo dibujados con el estilo real:
- **Lisos** (el actual, por defecto): color plano, número grande arriba, título en vertical.
- **Encuadernado clásico:** dos pares de franjas doradas («nervios») arriba y abajo del lomo, y el título sobre una etiqueta rectangular más clara. El número queda chico, entre los nervios de arriba.
- **Tela o cuero:** el mismo esquema que el liso, con una textura sutil de trama de tela (patrón CSS, sin imágenes), bordes un poco redondeados y un sombreado en los costados que da volumen.
- **Minimalista:** lomos más angostos (unos 4 rem en vez de 5,5–7,5), sin número grande, solo el título y la hora. Entran más tareas sin desplazarse.

El estilo se aplica al estante de **Hoy** y a la vista previa de otro día. Las miniaturas (la semana y las cajas de la Biblioteca) son demasiado chicas para mostrar el estilo: siguen como están y solo toman los colores.

### 2. Colores por actividad
Una fila por actividad (PDF, audio, video, Anki, libre), cada una con su muestra de color, el selector de color del sistema y «Restablecer». Un botón «Restablecer todos» vuelve a la paleta original.
- **El texto sobre el lomo** (blanco o azul marino) se elige solo, según el contraste con el color elegido. Así el título siempre se lee.
- **Los fondos suaves** (las tapas y los íconos) se calculan a partir del color elegido, en modo claro y en modo oscuro.
- Los colores valen en toda la app: estantes, miniaturas, Biblioteca, tiempo por actividad y Progreso.

### 3. Animaciones
Tres opciones: **Según el sistema** (por defecto, como hoy), **Activadas** y **Reducidas**. «Reducidas» quita el lomo que sube al pasar el mouse, la tapa que sale del estante y las transiciones.

## Reglas
- Se guarda en `app_settings` con tres claves: `spine_style`, `tone_colors` (JSON solo con los colores que se cambiaron) y `motion`. No hace falta migrar la base.
- Se aplica al arrancar, antes de mostrar la app, igual que el tema, para que no se vea un parpadeo con los valores por defecto.
- Un valor guardado que no es válido (por ejemplo, un color mal escrito) se ignora y se usa el de por defecto.
- El botón de tema claro/oscuro sigue en la barra superior, donde está.

## No-objetivos
- Tipografías, tamaño del texto y temas completos nuevos.
- Colores distintos para modo claro y modo oscuro: cada actividad tiene un solo color elegido.
- Exportar o importar la configuración.

## Enfoques
- **Elegido:** atributos en `<html>` (`data-spine`, `data-motion`) y variables CSS (`--c-pdf`, …) que se pisan con los valores elegidos. Los estilos de lomo son reglas CSS por atributo. Los componentes no cambian y no hay re-renderizado.
- **Descartado:** un componente de lomo distinto por estilo. Duplica la estructura y los atajos (marcar como hecha, abrir), y es más difícil de mantener.

## Etapas
- **Parte 1:** la pestaña Configuración, los cuatro estilos de lomo y las animaciones. Se prueba y se corrige.
- **Parte 2:** los colores por actividad, con el contraste automático y los fondos calculados. Se prueba y se corrige.
