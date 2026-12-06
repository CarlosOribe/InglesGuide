# InglesGuide — Resumen Conceptual, Funcional y Técnico (Para Empezar desde Cero)

> Este documento resume únicamente la **idea del producto**, sus **funcionalidades**, el **stack recomendado con su justificación** y las **decisiones técnicas críticas** aprendidas. No incluye decisiones de apariencia visual ni diseño de interfaz.

---

## 1. Concepto y Problema que Resuelve

**InglesGuide** es una aplicación de escritorio **local-first** (100% offline-ready y de **$0 costo**) diseñada como un **centro de mando personal para estudiar inglés todos los días**.

### El problema
Cuando estudias inglés por tu cuenta, tu material suele quedar disperso en muchos lugares:
- Libros de ejercicios y cuentos en PDF guardados en carpetas del equipo.
- Audios, podcasts y videos locales repartidos en distintas carpetas.
- Videos y playlists de YouTube (con distracciones y anuncios).
- Mazos de repetición espaciada en Anki.
- Notas sueltas en archivos de texto y un plan de estudio difícil de mantener constante.

### La solución
Unificar **planificación diaria + consumo de material + toma de notas + creación/repaso de tarjetas Anki + seguimiento de hábitos** en una sola aplicación local, siguiendo cuatro principios irrenunciables:
1. **No destructivo:** nunca copiar, duplicar ni modificar los archivos originales (PDFs, videos, audios) en el disco del usuario; la app solo guarda referencias (rutas) y metadatos.
2. **100% gratuito y local:** sin suscripciones, sin APIs pagas, sin depender de servidores externos. Toda la base de datos vive en la PC del usuario.
3. **Flujo conectado:** cada tarea del día enlaza directamente al recurso exacto que toca estudiar (un PDF en la última página leída, una carpeta de audios, un video o un mazo de Anki).
4. **Orientado a Linux de escritorio:** pensado para correr nativamente y ligero en Linux (con compatibilidad multiplataforma si se desea).

---

## 2. Funcionalidades del Sistema

### 2.1. Planificación de Rutinas Semanales en Markdown (`@enlaces`)
- **Perfiles de rutina múltiples:** permite crear y alternar entre distintos perfiles (ej. *Rutina Principal*, *Semana corta*, *Intensivo*) sin borrar el historial de días anteriores.
- **Definición de tareas en Markdown:** cada bloque de estudio se escribe como una línea de tarea (`- [ ] 09:30 Gramática Unidad 14 @pdf:id#last`) y soporta aplicación a un día puntual o a toda la semana (`Lun–Dom`).
- **Sistema de enlaces profundos (`@links`):**
  - `@anki:<mazo>` → abre ese mazo de Anki.
  - `@pdf:<id>#last` o `@pdf:<id>#p29` → abre un PDF en la última página leída o en una página fija.
  - `@video:<id>` / `@audio:<id>` → abre un archivo o video de YouTube específico.
  - `@playlist:<id>` → abre una lista de reproducción completa (por ejemplo, una carpeta de audios).
  - `@seccion:<pdfs|videos>` → abre esa sección de la biblioteca.
  - `@libre` → tarea sin recurso vinculado.
- **Autocompletado dinámico:** al escribir `@`, la app sugiere los PDFs, listas, videos, audios y mazos reales indexados.

### 2.2. Ejecución Diaria (Checklist + Cronómetro)
- **Materialización idempotente del día:** cada día genera sus entradas a partir del perfil activo sin duplicar tareas ni resetear las que ya se completaron.
- **Cambio de perfil en vivo:** al cambiar o crear un perfil nuevo, reemplaza solo las tareas pendientes de hoy mientras conserva intactas las tareas ya completadas y las tareas rápidas agregadas manualmente para ese día.
- **Tareas rápidas puntuales:** permite agregar una tarea solo para hoy sin alterar la plantilla semanal.
- **Registro de tiempo:** cronómetro por sesión que acumula el tiempo dedicado en cada tarea y por tipo de actividad (`pdf`, `video`, `audio`, `anki`, `custom`).
- **Vista de otros días:** permite consultar qué tareas están planificadas para otros días de la semana (`Lun–Dom`) y volver a hoy fácilmente.

### 2.3. Biblioteca Local Referenciada y Listas Automáticas por Carpeta
- **Selector nativo del sistema operativo:** elegir carpetas completas o archivos sueltos (PDF, MP4, MKV, WEBM, MP3, M4A, WAV) sin escribir rutas manualmente.
- **Carpetas recordadas:** guarda las carpetas conectadas para re-escanearlas o limpiar entradas obsoletas cuando se quita una carpeta (siempre sin tocar los archivos del disco).
- **Agrupación automática en listas de reproducción:** los videos y audios locales que viven dentro de una misma carpeta del disco se agrupan automáticamente en una playlist con el nombre de esa carpeta y **orden numérico natural** (ej. `ep1`, `ep2`, ..., `ep10`).
- **Detección de archivos movidos y relocalización:** si el usuario mueve un PDF de carpeta en su PC, la app marca el archivo como faltante sin borrar sus anotaciones y permite relocalizarlo eligiendo la nueva ubicación.
- **Filtros y búsqueda:** filtrar por tipo (Todos, Listas por carpeta, PDFs, Videos/Audios, YouTube) y buscar por nombre o ruta.

### 2.4. Lector de Libros y Cuadernos PDF (No Destructivo)
- **Renderizado local de PDFs** con navegación de páginas, zoom y guardado automático de la última página leída.
- **Capa de anotaciones superpuesta (coordenadas normalizadas `0..1`):**
  - Permite **escribir respuestas directamente encima** de ejercicios del PDF y **resaltar** zonas con distintos colores haciendo clic o arrastrando.
  - Al guardar coordenadas normalizadas (`0..1` respecto al tamaño de página) en SQLite, las anotaciones se mantienen alineadas a cualquier nivel de zoom y **el archivo PDF original nunca se altera**.

### 2.5. Reproductor Unificado (Local + YouTube sin Anuncios)
- **Reproducción local y de YouTube en un mismo lugar:**
  - Archivos locales servidos de forma segura por protocolo interno.
  - Búsqueda e importación de videos/playlists de YouTube usando `yt-dlp` local (sin API key paga), con reproducción directa de stream MP4 y puente HTTP local (`127.0.0.1`) de respaldo si el stream directo falla.
- **Herramientas para aprender idiomas:**
  - **Bucle A–B:** marcar punto A y punto B para repetir automáticamente una frase difícil (*shadowing*).
  - **Control de velocidad:** `0.75x`, `0.90x`, `1.0x`, `1.25x`, `1.5x`.
  - **Cola de reproducción:** selector de lista por carpeta, botones Anterior/Siguiente y opción **Auto-avanzar** al terminar una pista.
  - **Persistencia de progreso:** guarda la última posición al pausar.

### 2.6. Cuaderno de Notas Sincronizado
- **Notas por recurso o generales:** permite tomar apuntes mientras ves un video o lees un PDF; las notas quedan asociadas automáticamente al archivo abierto (o en un cuaderno general) con auto-guardado en SQLite.
- **Marcas de tiempo con 1 clic (`[MM:SS]`):** al pausar un video o audio, permite insertar el minuto exacto en la nota.
- **Puente directo a Anki:** seleccionar una línea o frase (por ejemplo `come up with = idear una solución`) y enviarla directamente al formulario de creación de tarjetas de Anki.

### 2.7. Integración con Anki Desktop (`AnkiConnect`)
- **Comunicación local por HTTP (`127.0.0.1:8765`):** verifica conexión real con el complemento gratuito `AnkiConnect` (código `2055492159`), sin depender de la nube.
- **Repaso integrado:** consulta mazos, tarjetas pendientes, permite revelar respuesta y calificar (`1 Again`, `2 Hard`, `3 Good`, `4 Easy`) con atajos de teclado.
- **Completado automático:** al llegar a `0` tarjetas pendientes de un mazo vinculado a una tarea del día, marca la tarea como completada automáticamente.
- **Captura rápida de tarjetas:** formulario para crear tarjetas `Basic` en el mazo elegido (alimentado desde el PDF, el reproductor o el cuaderno de notas).
- **Resiliencia:** si Anki está cerrado, permite abrirlo en segundo plano desde la app o completar la tarea manualmente.

### 2.8. Seguimiento de Hábitos y Progreso
- **Mapa de constancia (84 días):** historial diario basado en el porcentaje de tareas completadas cada día.
- **Racha configurable:** calcula racha actual y récord según un umbral elegido por el usuario (ej. completar al menos 50%, 70% o 100% del día).
- **Distribución de tiempo semanal:** resume cuánto tiempo se dedicó a cada actividad (PDF, video, audio, Anki, libre).

---

## 3. Con Qué se Debería Construir y Por Qué

| Capa | Tecnología recomendada | Por qué elegirla |
| :--- | :--- | :--- |
| **Shell de escritorio y backend local** | **Tauri v2 (Rust)** | Mucho más liviano en RAM y disco que Electron; acceso nativo y seguro al sistema de archivos, procesos locales (`yt-dlp`, `anki`), servidor HTTP loopback (`127.0.0.1`) y diálogos nativos de Linux. |
| **Interfaz y lógica de cliente** | **React 19 + TypeScript + Vite** | Ecosistema maduro, tipado estricto para modelos de datos complejos (rutinas, anotaciones, media), compilación rápida y gran soporte para pruebas unitarias/componentes. |
| **Estado global** | **Zustand** | Muy liviano, sin boilerplate, y permite **selectores granulares** para evitar que el cronómetro o el tiempo de reproducción re-rendericen toda la app cada segundo. |
| **Base de datos local** | **SQLite** (`tauri-plugin-sql` en app + `node:sqlite` nativo en tests) | Archivo único en disco, relacional, rápido, cero servidores externos, ideal para migraciones versionadas (`_migrations`) y consultas de progreso/anotaciones. Usar `node:sqlite` en Node 22+/26 evita compilar módulos nativos (`node-gyp`) para tests. |
| **Diálogos nativos de archivos** | **`tauri-plugin-dialog`** | Permite elegir carpetas y archivos con el explorador nativo del sistema operativo en lugar de tipear rutas a mano. |
| **Motor PDF** | **`pdfjs-dist` (PDF.js)** | Estándar open-source para renderizar PDFs localmente con control total del viewport y canvas, permitiendo superponer anotaciones sin modificar el PDF original. |
| **Integración YouTube** | **`yt-dlp` (CLI local del sistema)** | 100% gratuito, actualizado constantemente contra cambios de YouTube, resuelve búsquedas, playlists, subtítulos y streams directos sin API keys ni cuotas. |
| **Integración Anki** | **Anki Desktop + `AnkiConnect`** | Permite aprovechar el algoritmo FSRS/SM-2 oficial de Anki y sincronizar con AnkiWeb/móvil sin reinventar un motor de flashcards. |
| **Testing** | **Vitest + Testing Library + `cargo test`** | Pruebas rápidas de lógica SQLite en memoria, parsers, componentes y comandos Rust (escaneo de carpetas, parsing de `yt-dlp`). |

---

## 4. Arquitectura de Datos Recomendada (Tablas SQLite)

1. `media_items`: catálogo unificado de archivos locales (`pdf`, `video_local`, `audio_local`) y `youtube`, con ruta/URL, progreso (`last_position`, `total_units`, `status`) y bandera `is_missing`.
2. `collections` y `collection_items`: listas de reproducción ordenadas (incluyendo las auto-generadas por carpeta local usando `description = ruta_carpeta`).
3. `pdf_annotations`: resaltados y cajas de texto sobre PDFs con `rects_json` en coordenadas normalizadas `0..1`.
4. `study_notes`: notas Markdown por recurso (`media:<id>`) o cuaderno general (`general`).
5. `routine_templates` y `routine_blocks`: perfiles de rutinas semanales (`day_of_week` 0..6) con los enlaces profundos ya parseados.
6. `daily_entries`: instancias concretas de cada fecha (`YYYY-MM-DD`) con estado de completado y tiempo acumulado.
7. `study_sessions`: registro histórico de bloques de tiempo por tipo de actividad para métricas y mapa de 84 días.
8. `app_settings`: configuración clave-valor (`onboarding_done`, `watched_folders`, preferencias).

---

## 5. Lecciones Técnicas Clave para Evitar Bugs desde el Día 1

Si vuelves a empezar el proyecto desde cero, aplicar estas 7 reglas desde el inicio te ahorrará casi todos los problemas difíciles en Linux:

1. **Linux Wayland + WebKitGTK:** configurar `WEBKIT_DISABLE_DMABUF_RENDERER=1` al inicio de `main.rs` en Linux evita congelamientos de ventana (pantalla gris) al combinar `<canvas>` de PDF.js, `<video>` y edición de texto en Wayland.
2. **Escaneo de disco siempre asíncrono y acotado:** ejecutar el recorrido de carpetas en `tokio::task::spawn_blocking`, usar `entry.file_type()` (nunca seguir symlinks para evitar bucles infinitos), omitir carpetas ocultas (`.git`, `.cache`) y pesadas (`node_modules`, `target`), y fijar límites de profundidad y cantidad de archivos.
3. **SQLite en modo WAL + inserciones por lotes:** activar `PRAGMA journal_mode = WAL;` y `PRAGMA busy_timeout = 5000;`, y agrupar inserciones masivas (carpetas con cientos de audios) en `INSERT ... VALUES (...), (...)` por bloques de 50–100 filas para evitar cientos de `fsync` secuenciales.
4. **Selectores estrictos en el estado global:** aislar el cronómetro (`elapsedSeconds`) y el reloj de reproducción (`activeMediaTimeSec`) en micro-componentes dedicados; nunca suscribir vistas grandes al store completo.
5. **Caché del documento PDF y cancelación de renders:** cargar `pdfjsLib.getDocument(url)` una sola vez por archivo (destruyéndolo con `doc.destroy()` al cambiar de libro) y cancelar el `renderTask` en curso al cambiar rápido de página o zoom.
6. **`yt-dlp` actualizado para YouTube:** usar `--extractor-args youtube:player_client=android -f "18/b[ext=mp4]/b" --skip-download --socket-timeout 10` para obtener streams MP4 directos estables, y añadir `referrerpolicy="strict-origin-when-cross-origin"` en cualquier iframe embebido de respaldo. Nunca disparar el fallback de YouTube ante errores de archivos locales.
7. **Sincronización unidireccional de selección:** evitar dos `useEffect` que se escriban mutuamente entre el estado local (`selectedBook`/`selectedTrack`) y el global (`activeMediaItemId`), para prevenir bucles infinitos de React (`Maximum update depth exceeded`).
