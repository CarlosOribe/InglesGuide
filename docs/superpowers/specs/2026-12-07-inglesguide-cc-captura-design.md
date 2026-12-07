# InglesGuide · CC con captura a Notas y Anki (diseño)

Estado: aprobado por el usuario, con la parte 2 (karaoke). La idea es del usuario, con su proyecto anterior (`~/Proyectos/InglesGuide`, `ClosedCaptionsBar.tsx`) como referencia. Solo se leyó, no se modificó.

## Intención
Que mientras escuchas, la frase que se dice aparezca debajo del video o del audio, al mismo tiempo que la voz, y que con un clic puedas quedarte con una palabra o con la frase entera, para guardarla en tus notas o en un mazo de Anki.

## Lo que ya existe
- La frase actual debajo del reproductor, sincronizada con la voz, con «Repetir» y «A notas» para la frase entera.
- La transcripción del costado.
- Subtítulos de archivo, de YouTube y automáticos (whisper).

## Qué se construye

### Parte 1: palabras clickeables y tarjeta de captura
- **Recuadro CC** debajo del video o del audio: la frase actual en letra grande, sobre fondo oscuro, con un botón **CC** para mostrarlo u ocultarlo (reemplaza a «Mostrar/Ocultar subtítulos»; la tecla S sigue igual).
- **Cada palabra es un botón.** Al hacer clic en una:
  - el audio o video **se pausa**, para que la frase no se escape;
  - la palabra queda marcada. Si haces clic en otra de la misma frase, se marca todo el tramo entre las dos (por ejemplo, «*look forward to*»);
  - abajo aparece la **tarjeta de captura**.
- **«Capturar frase»** marca la frase entera.
- **Tarjeta de captura:**
  - **Frente:** lo marcado, y lo puedes editar.
  - **Reverso:** el significado, que escribes tú.
  - **Contexto:** la frase completa, el título y el minuto, puesto solo.
  - **A notas:** lo agrega a la nota de ese audio o video, con su marca de tiempo, que al tocarla salta a ese momento, como hoy «A notas».
  - **A Anki:** crea una tarjeta en el mazo que elijas (se recuerda el último). El contexto va en el reverso, debajo del significado.
  - **Cancelar** o Esc la cierra. Al guardar sigue la reproducción.
- En la transcripción del costado, cada frase tiene también «Capturar» para usarla desde ahí.

### Parte 2 (opcional): palabra por palabra
- En los subtítulos automáticos, **se ilumina cada palabra a medida que se dice**, como en el karaoke. whisper puede dar el tiempo de cada palabra.
- En los subtítulos de archivo o de YouTube solo hay tiempo por frase, así que ahí se sigue iluminando la frase entera.

## Reglas
- Funciona con todo lo que tenga subtítulos: archivos `.srt` o `.vtt`, YouTube (enlace o descargado) y automáticos.
- **Anki:** la tarjeta se crea con AnkiConnect, que ya usa la app para listar los mazos.
  - Si Anki está cerrado, el botón lo avisa («Abre Anki para enviar la tarjeta») y no se pierde lo escrito.
  - Usa el tipo de nota básico de Anki («Basic» o «Básico», según el idioma de tu Anki).
- Las tarjetas repetidas las rechaza Anki. La app lo avisa con «Ya tienes esa tarjeta en el mazo».

## No-objetivos
- Traducir o buscar el significado de forma automática (diccionario o traductor).
- Audio en la tarjeta de Anki (recortar el fragmento).
- Editar los subtítulos.

## Enfoques
- **Elegido:** ampliar el `SubLine` actual (la frase de debajo) con palabras como botones, y sumar una tarjeta de captura en el mismo `PlayerView`. Anki se agrega como un comando `anki_add_note` en `anki.rs`, reutilizando el cliente de AnkiConnect que ya existe.
- **Descartado:** subtítulos encima del video (estilo Netflix). El usuario los quiere debajo, y además los audios no tienen imagen.

## Parte 2: cómo quedó (2026-12-07)
- whisper corre con `--dtw small.en -nfa` y salida JSON. Cada palabra va al VTT como marca de karaoke (`<00:00:05.680>`).
- Medido con una pista del Cd3, los tiempos normales de whisper iban más de 1 s adelantados respecto de la voz; con DTW quedan dentro de unos 0,2 s.
- Genera más lento (66 s de audio en 27 s, antes 15 s). También transcribe las frases en español del curso, en vez de marcarlas como `[speaking Spanish]`.
- El lector toma esas marcas, y también las de los subtítulos automáticos de YouTube. Sin marcas, sigue estimando por el largo de cada palabra.
- Los subtítulos generados antes se ofrecen para regenerar, uno por uno o con el botón de la lista.
