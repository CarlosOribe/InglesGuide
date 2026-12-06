# InglesGuide · Fase 4 — practicar la escucha: bucle, velocidad, subtítulos y YouTube

Estado: **aprobado** por el usuario el 2026-12-06 ("si, procede").

## Intención y por qué
El usuario escucha audios y ve videos *intentando entenderlos*: toma notas de lo importante y vuelve a ver lo que necesita. Pidió avanzar con la fase 4 y aceptó sumar subtítulos ("sí, me servirían").

La app ya tiene notas con marcas `[MM:SS]` y Ctrl+clic para saltar (fase 2). Esta fase agrega lo que hace falta para **volver a escuchar con comodidad** y **entender**:
- repetir una frase;
- bajar la velocidad;
- leer lo que se dice;
- traer material de YouTube.

## Objetivos

### 1. Bucle A–B
- Marcar el inicio (A) y el fin (B) mientras suena. Al llegar a B vuelve a A, sin fin, hasta quitar el bucle.
- Se ve como un tramo resaltado en la barra de avance, con las horas de A y B.
- Si B queda antes que A, se intercambian. Si hay menos de 0,5 s entre A y B, se ignora.
- El bucle se olvida al cambiar de pista. Es una herramienta del momento, no se guarda.

### 2. Velocidad
- Pasos 0.5 · 0.75 · 0.9 · 1 · 1.1 · 1.25 · 1.5, con `preservesPitch` para que la voz no suene distinta.
- Se recuerda por recurso, en la clave `speed:<mediaId>` de `settings`.

### 3. Retroceder y avanzar
- ← retrocede 5 s y → avanza 5 s.
- El botón "−5 s" queda visible junto a Play.

### 4. Subtítulos
- **De dónde salen:** un archivo al lado del audio o video con el mismo nombre base. Se elige en este orden:
  1. `.en.vtt`
  2. `.en.srt`
  3. `.vtt`
  4. `.srt`
  5. cualquier `.<lang>.vtt` o `.srt` cuyo idioma empiece con `en`, como `en-US`.
- **Al leerlos:**
  - Se aceptan VTT y SRT.
  - Se quitan las etiquetas (`<c>`, `<i>`, marcas de tiempo internas).
  - En los subtítulos automáticos de YouTube, cada línea "rodante" se repite en la siguiente; se deduplican para dejar frases limpias.
- **La frase actual:** se ve grande debajo del video, o en lugar del área vacía en un audio. Un botón la **oculta** para intentar primero sin texto; el estado se recuerda en `settings` como `subs_visible`.
- **La transcripción:** una lista desplazable que sigue al audio y resalta la frase actual. Al hacer clic en una frase se salta a su inicio.
- **Acciones sobre una frase** (la actual o la elegida):
  - **Repetir:** pone el bucle A–B en `[inicio, fin]` de la frase.
  - **A notas:** abre el panel de notas si está cerrado e inserta `[MM:SS] texto de la frase` en la posición del cursor.
- **Sin subtítulos:** el área no aparece y no se muestra ningún error.

### 5. YouTube
- En Biblioteca, el botón "Agregar de YouTube" lleva a un campo para pegar un enlace de un video o una lista.
- La app ejecuta `yt-dlp` y baja el video en mp4 de hasta 720p, con subtítulos en inglés: los manuales si existen, si no los automáticos, en VTT.
- **Destino:** una carpeta propia de la app, `~/Vídeos/InglesGuide/` (el directorio de videos del sistema). Una lista va a una subcarpeta con su nombre, con los archivos numerados.
- **Después de bajar:** esa carpeta se agrega como carpeta conectada y se escanea. Así el video queda en la biblioteca como cualquier video local, con progreso, notas, marcas, bucle y subtítulos, y una lista de YouTube se convierte en una **lista por carpeta**.
- **Durante la descarga:**
  - Se ve el progreso: título, porcentaje y "video N de M".
  - Se puede cancelar.
  - Un error se muestra con el mensaje de yt-dlp resumido.
- Si `yt-dlp` no está instalado, se dice así y cómo instalarlo.

### 6. Atajos del reproductor
Ninguno actúa mientras se escribe, por ejemplo en las notas.

| Tecla | Acción |
|---|---|
| Espacio | Reproducir o pausar |
| ← / → | −5 s / +5 s |
| A / B | Marcar el inicio o el fin del bucle |
| Esc | Quitar el bucle |
| R | Repetir la frase actual (bucle sobre esa frase) |
| `,` / `.` | Bajar o subir la velocidad |
| S | Mostrar u ocultar los subtítulos |

Una ayuda "Atajos" en el reproductor los lista.

## No-objetivos
- Ver YouTube sin bajarlo (*streaming*).
- Traducir subtítulos.
- Subtítulos en otros idiomas.
- Editar subtítulos.
- Generar subtítulos con reconocimiento de voz.
- Descargas en segundo plano después de cerrar la app.
- Elegir la calidad del video.
- Modificar o mover archivos del usuario: los subtítulos solo se leen.

## Anti-objetivos
- Que un atajo dispare mientras se escribe una nota.
- Que el bucle se "escape": al saltar fuera del tramo con la barra o con ←/→, el bucle se mantiene y vuelve a A solo al pasar B.
- Bloquear la ventana durante una descarga.
- Dejar archivos a medias como si fueran videos válidos: yt-dlp usa `.part` y solo se escanea al terminar.

## Restricciones
- Tauri 2 en Linux (WebKitGTK). Los códecs del sistema ya están: gst-libav, good, bad y ugly.
- `yt-dlp` 2026.10.26 y `ffmpeg` 9 ya están instalados en el equipo del usuario.
- La app solo escribe en su carpeta de descargas. Los archivos del usuario nunca se modifican.
- El escáner tiene que seguir ignorando `.vtt`, `.srt` y `.part` como recursos.
- Los textos de la interfaz van en español.

## Enfoques considerados
- **Subtítulos.**
  - **Elegido:** la app los lee (Rust busca el archivo y devuelve el texto; TS los interpreta) y los muestra ella misma. Es lo que permite la transcripción, el clic, "Repetir" y "A notas".
  - **Descartado:** `<track>` nativo, que solo pinta texto sobre el video y no sirve para audio.
- **YouTube.**
  - **Elegido:** bajar con yt-dlp y reutilizar el reproductor local.
  - **Descartado:** embeber YouTube, que depende de la conexión y de su reproductor, con bucle y velocidad limitados, y deja las notas desacopladas del archivo.

## Lo que decidió el usuario
- Hacer la fase 4 ahora.
- Incluir subtítulos.
- La forma de uso (entender, tomar notas, volver a ver) guía las acciones sobre cada frase.

## Lo que queda al builder (decisiones del implementador)
- **Rust:**
  - `find_subtitles(media_path) -> Option<{ path, text }>`.
  - `youtube_download(url) -> id` lanza yt-dlp en un hilo y emite eventos `yt-progress` y `yt-done` / `yt-error`.
  - `youtube_cancel(id)`.
  - El progreso se lee de la salida de `yt-dlp --newline` con una plantilla `--progress-template` propia.
- **TS:**
  - `parseSubtitles(text) -> Cue[]`, con `Cue = { start, end, text }` y pruebas con VTT y SRT reales, incluido uno automático de YouTube.
  - `cueAt(cues, t)` con búsqueda binaria.
  - Un hook `useLoop` con A y B.
- **Ubicación de la interfaz:** la transcripción va en una columna junto al video y debajo en ventanas angostas. Si el panel de notas está abierto, la transcripción pasa a una pestaña "Transcripción" del mismo costado, para no tener tres columnas.

## Decisiones tomadas tras la revisión del builder (son mías; el usuario las revisa al aprobar)
1. **Controles propios también para el video.**
   - Se quitan los controles nativos de `<video>`. Audio y video comparten la misma barra: Play, −5 s, la barra de avance con el tramo A–B, la velocidad, los subtítulos y, solo en video, pantalla completa.
   - Motivo: el tramo A–B tiene que verse en la barra y los atajos no deben duplicarse con las teclas nativas.
   - Al hacer clic en el video se pausa o se reanuda.
2. **Videos sueltos en `~/Vídeos/InglesGuide/Videos sueltos/`.**
   - Juntos forman una lista "Videos sueltos". "Pasar solo al siguiente" puede encadenarlos; se acepta, porque se puede apagar.
   - Motivo: una carpeta por video llenaría *Listas por carpeta* de listas de un solo elemento.
3. **Un video de una lista que falla** (privado, borrado o bloqueado): la descarga sigue con los demás (`--ignore-errors`) y al terminar avisa cuáles faltaron. Se escanea lo que sí se bajó.
4. **Una descarga a la vez, visible en toda la app.**
   - Mientras baja, el campo de enlace queda deshabilitado con "Ya hay una descarga en curso".
   - El estado vive en un store global. En la barra superior hay un indicador chico (porcentaje + cancelar) visible desde cualquier vista.
5. **Restos de descargas:** al cancelar o ante un error se borran los restos (`.part`, `.fNNN.*`, `.ytdl`) **solo dentro de la carpeta de la app**.
6. **Atajo R con un bucle activo:** cambia el bucle a la frase actual.

## Elegir entre descargar o guardar el enlace (pedido del usuario, 2026-12-06)
- **Al pegar un enlace,** la app pregunta qué hacer, mostrando el título y el tamaño estimado:
  - **Descargar:** lo descrito en la sección 5.
  - **Guardar enlace:** crea un `media_items` con `kind='youtube'` y `path` = la URL canónica (`https://www.youtube.com/watch?v=<id>`; las listas, un ítem por video). Se reproduce desde YouTube y necesita internet.
- **Subtítulos en modo enlace:** `yt-dlp --skip-download` baja solo los subtítulos en inglés (VTT) a la caché de la app. Así la transcripción, "Repetir" y "A notas" funcionan igual que con un archivo local.
- **Los mismos controles en los dos casos:** velocidad, −5 s, bucle A–B (en modo enlace con precisión de ±0,2 s, por sondeo del tiempo), atajos y notas con `[MM:SS]`.
- **En la Biblioteca,** un ítem de enlace lleva un ícono de nube y la acción "Descargar", para pasarlo a local más tarde conservando el mismo id, el progreso y las notas.
- **Prueba previa:** antes de construir, una prueba descartable verifica en la ventana real (WebKitGTK) que se puede reproducir YouTube en modo enlace. Se prueban dos vías:
  - **A:** el reproductor de YouTube embebido (IFrame API).
  - **B:** la URL directa del stream obtenida con `yt-dlp -g`, reproducida en el `<video>` propio.

  La que funcione define cómo se reproduce el modo enlace.

## Resultado de la prueba (2026-12-06, en la ventana real del usuario)
- **A funciona:** se ve, se oye, y funcionan Play, −5 s, velocidad y el bucle A–B. **El modo enlace usa la IFrame API de YouTube** (`www.youtube.com`, `playerVars: { playsinline: 1, rel: 0, origin }`), con el tiempo sondeado cada 200 ms para el bucle, los subtítulos y `[MM:SS]`.
- **B no funciona:** el `<video>` de WebKitGTK rechaza la URL directa de googlevideo. Se descarta.
- **Consecuencias para el modo enlace:**
  - Los controles de la barra propia llaman a la API (`playVideo`, `seekTo`, `setPlaybackRate`); las velocidades se limitan a las de `getAvailablePlaybackRates()`.
  - Con el foco dentro del iframe, las teclas las recibe YouTube, y los atajos de la app no actúan hasta volver a hacer clic fuera. Se acepta.
- **yt-dlp:**
  - Hace falta un `yt-dlp-ejs` al día. El 0.8.0 falló con el reproductor actual de YouTube y el 0.9.0 funciona.
  - Si una descarga falla con "Requested format is not available", la app sugiere actualizar `yt-dlp` y `yt-dlp-ejs`.
  - Para los subtítulos se usa `--sub-langs en,en-orig`, no `en.*`: este último pide además las traducciones automáticas (`en-de`, …) y YouTube responde 429.
  - Comprobado: `-f "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]" --merge-output-format mp4` deja `Título.mp4` y `Título.en.vtt`.


## Ajustes pedidos por el usuario (2026-12-06, tras probarlo)
- **Lista «Videos de YouTube»:** los enlaces guardados sueltos forman una lista automática que se mantiene sola. Así aparecen en el selector "Lista" y en la pestaña de listas de la Biblioteca, que ahora se llama "Listas". Al descargar el último enlace suelto, la lista desaparece.
- **Sin código de Google en la app:** se deja de cargar la IFrame API (`iframe_api`). El video va en un `<iframe>` de `youtube.com/embed` con `enablejsapi=1` y la app le habla solo por `postMessage` (`ytBridge.ts`), aceptando mensajes únicamente de ese iframe y de los orígenes de YouTube. El código de YouTube corre aislado en su propio origen y no puede tocar la base ni los comandos de la app.
