# InglesGuide · Subtítulos automáticos (diseño)

Estado: aprobado por el usuario. Prueba previa hecha (ver abajo). El usuario eligió «generarlos solos»; el resto lo propone el agente.

## Intención
Que todo audio o video local tenga subtítulos en inglés, aunque no venga con un `.srt` o `.vtt`, para leer mientras escuchas y usar lo que ya existe (frase actual, transcripción, Repetir, A notas).

## Qué se construye

### Parte 1: generar los subtítulos de un archivo
- En el reproductor, si el archivo no tiene subtítulos, aparece **«Generar subtítulos»** donde iría la transcripción.
- Al pulsarlo, la app extrae el audio con `ffmpeg` y lo transcribe con **whisper.cpp** (`whisper-cli`) en inglés, en tu equipo y sin internet. Muestra el avance en porcentaje y un botón **Cancelar**.
- Al terminar, los subtítulos aparecen solos, con todas las funciones de siempre, y quedan marcados como «Subtítulos automáticos».
- Se guardan en la carpeta de datos de la app (`subtitulos/`), **nunca junto a tus archivos**. Se generan una sola vez por archivo.
- Si junto al archivo ya hay un `.srt` o `.vtt`, se usa ese, como hoy. Los automáticos son el último recurso.
- **El modelo de voz** (`ggml-small.en`, unos 470 MB) se descarga una sola vez, la primera vez que generas subtítulos, avisando antes el tamaño. Después todo funciona sin conexión.

### Parte 2: toda una lista en segundo plano
- En una lista o carpeta (por ejemplo *Cd3 - Gimnasia Gramatical*, con 60 pistas), un botón **«Generar subtítulos de toda la lista»**.
- Se procesan de a uno en segundo plano, con un indicador en la barra superior como el de las descargas de YouTube, mientras sigues usando la app.

## Reglas
- Solo archivos locales de audio y video. Los enlaces de YouTube sin descargar siguen usando los subtítulos de YouTube.
- Un solo trabajo a la vez. Si generas otro, se pone en cola.
- Si `whisper-cli` o `ffmpeg` no están instalados, el botón explica cómo instalarlos en vez de fallar.
- Si cancelas o falla a la mitad, no queda ningún archivo a medias.
- Los procesos se cierran si cierras la app, como las descargas de YouTube.

## Modelo y velocidad (a confirmar en la prueba previa)
- **small.en:** buena precisión con inglés claro de curso. En un portátil Alder Lake de 12 hilos se estima entre 4 y 6 veces más rápido que el audio: una pista de 1 minuto tarda unos 15 segundos y un video de 50 minutos, unos 10 minutos.
- Si la prueba sale lenta, se usa **base.en** (unos 150 MB, unas 3 veces más rápido y un poco menos preciso).

## No-objetivos
- Traducir los subtítulos al español.
- Editar a mano los subtítulos generados.
- Usar la GPU: whisper.cpp anda bien en CPU, y la GPU Intel integrada no se aprovecha bien.

## Enfoques
- **Elegido:** llamar a `whisper-cli` (paquete `whisper-cpp`) como programa externo, igual que `yt-dlp`. No agrega compilación pesada a la app y se actualiza con el sistema.
- **Descartado:** compilar whisper.cpp dentro de la app (`whisper-rs`). Agrega cmake y clang a la compilación y algunos minutos más de build.
- **Descartado:** `faster-whisper` en Python. Es más rápido en CPU, pero instala unos cientos de MB de dependencias de Python.

## Prueba previa: resultado (2026-12-07, whisper-cpp 1.9.5, 10 hilos)
| Modelo | Pista Cd3 (66 s) | Video (120 s) | Calidad |
|---|---|---|---|
| base.en | 7 s | 21 s | Inventa palabras al oír español («Eja is professora») |
| small.en | 15 s | 40 s | Inglés correcto. El español lo marca `[speaking Spanish]` |

**Se elige small.en.** Va entre 3 y 4,4 veces más rápido que el audio: una pista de 1 minuto tarda unos 15 segundos, y un video de 50 minutos, unos 17.

## Instalación en otras distribuciones
En Arch y CachyOS: `sudo pacman -S whisper-cpp`. En Ubuntu y Fedora no hay paquete oficial, así que `INSTALACION.md` explicará cómo compilarlo, que son unos pocos comandos.
