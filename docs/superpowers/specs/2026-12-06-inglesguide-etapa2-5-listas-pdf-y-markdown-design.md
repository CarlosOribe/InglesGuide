# InglesGuide · Etapa 2.5 — carpetas de PDFs y listas que siguen solas

Estado: **aprobado** por el usuario el 2026-12-06 ("si si aprovado, procede").

## Por qué
Tras usar la fase 2, el usuario pidió dos cosas antes de Anki:
1. En Biblioteca → *Listas por carpeta* no aparecen sus carpetas de PDFs. Le resultó raro.
2. En el editor de la rutina quiere que la lista siga sola al pulsar Enter, como en Obsidian. No le resultó pesado, pero así es más práctico.

Además, la captura del usuario mostró un fallo: las tareas `@seccion:pdfs` y `@seccion:videos` se pintan con el verde de "Libre".

## Objetivos
- **Lista que sigue sola.** En el editor de la rutina:
  - Enter en una línea `- [ ] …` o `- [x] …` crea una línea nueva `- [ ] ` con la misma sangría.
  - Enter en una línea que es solo el prefijo (`- [ ] `) quita el prefijo y sale de la lista.
  - Enter con el cursor en medio de la tarea la corta en dos, y la segunda parte empieza con `- [ ] `.
  - Una viñeta simple `- …` sigue con `- `.
  - Si la lista de sugerencias del `@` está abierta, Enter elige la sugerencia, como hasta ahora.
  - Ctrl+Z deshace lo que se insertó solo.
- **Carpetas de PDFs.** Cada carpeta conectada que tenga PDFs aparece en *Listas por carpeta* como un estante rojo.
  - El estante muestra "N de M terminados".
  - Al abrirlo, la Biblioteca muestra solo los libros de esa carpeta, cada uno con su página. Un chip "Carpeta: <nombre>" con ✕ quita el filtro.
  - En la rutina, `@playlist:<id>` de una carpeta de PDFs se sugiere con la etiqueta "Lista · <nombre> (PDFs)".
  - La tarea abre el primer libro sin terminar en su última página.
  - La tapa de esa tarea muestra el libro siguiente y el verbo "Empezar a leer" o "Seguir leyendo".
- **Colores.**
  - `@seccion:pdfs` usa el tono pdf (rojo) y `@seccion:videos` el tono audio (azul).
  - Las listas de PDFs usan el tono pdf; las de video, el tono video.

## No-objetivos
- Un editor Markdown completo (CodeMirror, vista previa, resaltado de sintaxis).
- Listas numeradas.
- La continuación en el panel de notas, que es texto libre.
- Carpetas anidadas o listas manuales.

## Anti-objetivos
- Romper el Ctrl+Z del cuadro de texto.
- Que Enter deje de elegir una sugerencia del `@`.
- Perder o mezclar las listas de audio y video que ya existen.
- Que un PDF se abra en el reproductor.

## Restricciones
- No cambia el esquema. `collections.kind` tiene `CHECK (kind IN ('folder','manual'))`, y reconstruir la tabla con `foreign_keys` activo borraría en cascada `collection_items`.
- La app nunca modifica archivos del usuario.

## Enfoques considerados
**Continuación de listas**
1. **Elegido: manejar Enter en el `textarea` actual.** Una función pura calcula el reemplazo y se aplica con `document.execCommand("insertText")`, que conserva la pila de deshacer nativa. Donde no existe, como en jsdom, se aplica a mano.
2. Cambiar a CodeMirror con un modo Markdown. Se descartó porque es mucho peso y estilo nuevo para una sola tecla.

**Carpetas de PDFs**
1. **Elegido: colecciones `kind='folder'` con `description = "pdf:" + carpeta`.**
   - Una ruta absoluta nunca empieza con `pdf:`, así que no choca con las listas de audio y video de la misma carpeta, y respeta `UNIQUE(kind, description)`.
   - Un helper `isPdfShelf(c)` y la limpieza de huérfanas conocen el prefijo.
2. Una migración que reconstruya `collections` con un nuevo `kind`. Se descartó por el riesgo de cascada descrito arriba (pool de conexiones y `PRAGMA foreign_keys`).
3. Calcular las carpetas al vuelo, sin colección. Se descartó porque no tendría un id para `@playlist:` en la rutina.

## Decisiones del implementador (marcadas como mías)
- **Tonos.** `videoListIds` pasa a `listTones(db): Map<string, Tone>` (id → `pdf | audio | video`), y `toneOfLink` recibe ese mapa.
- **Navegación.**
  - Abrir el primer PDF sin terminar se resuelve en `coverInfo`, con un campo nuevo `target?: View`. `TodayView.start` lo prefiere sobre `resolveLink`, que sigue siendo síncrono.
  - Si todo está terminado, abre el primero.
- **Vista filtrada.** La vista `library` acepta `folder?: string`.
- **Orden.** Los libros de un estante se ordenan con el mismo orden natural que los audios.
