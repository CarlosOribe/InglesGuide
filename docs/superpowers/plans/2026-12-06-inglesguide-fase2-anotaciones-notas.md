# InglesGuide — Fase 2 (Anotaciones y Cuaderno) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Escribir respuestas y resaltar sobre los PDF sin modificarlos, y tomar notas por recurso o generales con marcas `[MM:SS]` / `[p. N]` que saltan a ese punto, sin perder nunca lo escrito.

**Architecture:**
- **Esquema:** una migración v2 agrega `pdf_annotations`, `study_notes` y la columna `media_items.removed`. "Quitar carpeta" pasa a ser un borrado suave.
- **Anotaciones:** una capa de `div`/`textarea` posicionados en `%` sobre el canvas de PDF.js.
- **Notas:** un panel lateral reutilizable (lector y reproductor) más una vista Cuaderno.
- **Lógica:** toda la lógica no visual vive en repos y funciones puras probadas con `node:sqlite`.

**Tech Stack:** React 19 · TypeScript · Zustand · Vitest + Testing Library · `Db` (`select`/`execute`) con migraciones TS · pdfjs-dist 6 · lucide-react. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-06-inglesguide-fase2-anotaciones-notas-design.md` (aprobado). Sistema visual: `inglesguide/DESIGN.md`.

## Global Constraints

- Sin dependencias nuevas. El esquema nuevo va en la migración `version: 2, name: "fase2"`, idempotente (el runner no usa transacciones).
- `pdf_annotations.media_id` y `study_notes.key` **sin** `ON DELETE CASCADE`. El PDF y los archivos del usuario nunca se escriben.
- Coordenadas en `0..1` respecto a la página: `rects_json = [[x,y,w,h], ...]`.
- Tamaño de letra de las respuestas fijo: `TEXT_SIZE = 0.014` × altura de página. Tinta `ink`. Colores de resaltado: `yellow | green | pink | blue`.
- Claves de nota: `general` y `media:<id>`. Formato de marca, fijo para la Fase 3: `[MM:SS]`, `[H:MM:SS]` y `[p. N]`.
- La UI va en español y sigue `DESIGN.md`: Figtree, iconos lucide sin emojis, foco visible, contraste ≥ 4.5:1, movimiento 150–250 ms con `prefers-reduced-motion`.
- Atajos de teclado:
  - `V` = Leer, `T` = Texto, `H` = Resaltar.
  - `Supr` borra la selección; `Ctrl+Z` deshace.
  - `Ctrl+.` abre o cierra Notas; `Ctrl+M` inserta una marca.
  - Ninguno actúa mientras el foco está en un `input` o `textarea`, salvo `Ctrl+M`, que actúa justamente dentro del editor de notas.
- Autoguardado de notas con debounce de 800 ms, y además al cambiar de pestaña o recurso, al desmontar y al cerrar la ventana.
- Cada tarea se commitea con la línea `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Escribir una nota y salir de la vista (o cerrar la ventana) antes de 800 ms → la nota se guarda (Task 6, `guarda al desmontar antes del debounce`).
2. "Pasar solo al siguiente" mientras se escribe → lo escrito queda en la nota del episodio anterior y el panel pasa a la nota del nuevo (Task 6, `cambiar de recurso guarda la nota saliente`).
3. Un cuadro de texto que queda solo con espacios → se descarta y no deja una fila vacía (Task 4, `descarta cuadros vacíos o en blanco`).
4. Cambiar de página con un cuadro en edición → la respuesta se guarda en la página donde se escribió (Task 4, `cambiar de página guarda el cuadro en edición`).
5. Abrir el mismo PDF con otro zoom → las anotaciones quedan en el mismo lugar relativo (Task 3, `ida y vuelta píxeles↔0..1`; Task 4, `posiciona en porcentajes`).

---

### Task 1: Migración v2 y "Quitar carpeta" sin pérdida

**Files:**
- Modify: `inglesguide/src/db/schema.ts`, `inglesguide/src/library/libraryRepo.ts`
- Test: `inglesguide/src/db/schema.test.ts` (o el test de migraciones existente), `inglesguide/src/library/libraryRepo.test.ts`

**Interfaces:**
- Produces:
  - tablas `pdf_annotations(id, media_id, page, kind, rects_json, text, color, created_at, updated_at)` con índice `(media_id, page)`;
  - tabla `study_notes(key PK, body, updated_at)`;
  - columna `media_items.removed INTEGER NOT NULL DEFAULT 0`;
  - `MediaItem.removed: 0 | 1`.

- [ ] **Step 1: Tests (fallan)**
  - `migración 2 sobre una base de la fase 1`: con una base migrada solo a v1 y con un `media_items`, aplicar todas las migraciones conserva la fila con `removed = 0` y crea `pdf_annotations` y `study_notes`. Correr `migrate` dos veces no falla.
  - `quitar carpeta oculta y no borra`: `removeFolder(db, '/l')` deja la fila con `removed = 1`. `listMedia` y `listCollections` ya no la muestran. `getMedia(id)` la devuelve con `removed: 1`.
  - `volver a agregar la carpeta recupera id y anotaciones`: insertar una fila en `pdf_annotations` para el ítem, quitar la carpeta y luego `importScan` del mismo path → mismo `id`, `removed = 0`, y la anotación sigue ahí.
  - `relocalizar sobre un duplicado mueve anotaciones y nota`: con los ítems A (id 1, con nota `media:1` "a") y B (path destino, con anotación y nota `media:2` "b"), `relocate(db, 1, pathDeB)` → B ya no existe, la anotación de B queda con `media_id = 1` y la nota `media:1` es `"a\n\nb"`.
  - `rebuildFolderCollections ignora ocultos`: una carpeta de audios oculta no genera lista.
- [ ] **Step 2:** `pnpm test src/db src/library/libraryRepo` → FALLA.
- [ ] **Step 3: Implementar**
  - **Migración 2:**
    - `CREATE TABLE IF NOT EXISTS` para las dos tablas, con `kind CHECK IN ('text','highlight')`;
    - `CREATE INDEX IF NOT EXISTS pdf_annotations_page ON pdf_annotations(media_id, page)`;
    - el `ALTER TABLE media_items ADD COLUMN removed ...` debe ser idempotente: extender `Migration` con un `guard?: (db) => Promise<boolean>` por sentencia, o comprobar con `SELECT 1 FROM pragma_table_info('media_items') WHERE name='removed'` en `migrate`. Decisión del implementador; dejar un comentario con el porqué.
  - **`libraryRepo`:**
    - `importScan` pasa a hacer upsert `SET is_missing = 0, removed = 0`;
    - `removeFolder` hace `UPDATE ... SET removed = 1` en lugar de borrar las filas, pero sigue borrando las colecciones de esa carpeta;
    - `listMedia`, `rebuildFolderCollections` (los dos `SELECT`) y `refreshMissing` filtran `removed = 0`;
    - `relocate`: antes del `DELETE`, ejecutar `UPDATE pdf_annotations SET media_id = ? WHERE media_id = <dup>` y fusionar `study_notes`, concatenando con `\n\n` si ambas existen y borrando la del duplicado.
  - `collectionItems` no necesita filtro, porque las listas ocultas ya no existen.
- [ ] **Step 4:** `pnpm test` → todo en verde.
- [ ] **Step 5:** Commit `feat(db): migración fase 2 y quitar carpeta sin perder datos`.

### Task 2: Repositorios de anotaciones y notas

**Files:**
- Create: `inglesguide/src/pdf/annotationsRepo.ts`, `inglesguide/src/notes/notesRepo.ts`
- Test: `inglesguide/src/pdf/annotationsRepo.test.ts`, `inglesguide/src/notes/notesRepo.test.ts`

**Interfaces:**
- Consumes: las tablas de la Task 1.
- Produces:
  ```ts
  export type Rect = [number, number, number, number];
  export type AnnColor = "ink" | "yellow" | "green" | "pink" | "blue";
  export interface Annotation { id: number; media_id: number; page: number; kind: "text" | "highlight"; rects: Rect[]; text: string | null; color: AnnColor }
  listAnnotations(db, mediaId: number, page: number): Promise<Annotation[]>
  createAnnotation(db, a: Omit<Annotation, "id">): Promise<Annotation>
  updateAnnotation(db, id: number, patch: Partial<Pick<Annotation, "rects" | "text" | "color">>): Promise<void>  // también actualiza updated_at
  deleteAnnotation(db, id: number): Promise<void>
  restoreAnnotation(db, a: Annotation): Promise<void>   // reinserta con el mismo id
  annotatedPages(db, mediaId: number): Promise<number[]> // ordenadas

  export interface NoteSummary { key: string; title: string; kind: MediaKind | null; removed: boolean; updated_at: string; excerpt: string }
  noteKeyFor(mediaId: number): string                   // "media:12"
  getNote(db, key: string): Promise<string>             // "" si no existe
  saveNote(db, key: string, body: string): Promise<void> // body.trim()==="" borra la fila
  listNotes(db, q?: string): Promise<NoteSummary[]>
  ```
- [ ] **Step 1: Tests (fallan)**
  - **Anotaciones:**
    - crear dos en la página 1 y una en la 2 → `listAnnotations(…,1)` devuelve 2, con `rects` ya parseados;
    - `updateAnnotation` cambia `text` y `rects`;
    - `deleteAnnotation` seguido de `restoreAnnotation(a)` → vuelve con el mismo `id`;
    - `annotatedPages` → `[1, 2]`.
  - **Notas:**
    - `getNote` de una clave inexistente → `""`;
    - `saveNote` y luego `getNote` → el mismo texto;
    - `saveNote(key, "  ")` borra la fila;
    - `listNotes`:
      - "general" va primero, con `title: "General"` y `kind: null`;
      - una nota `media:<id>` trae el `title` y el `kind` del recurso y `removed: true` si está oculto;
      - el orden de las demás es `updated_at` descendente;
      - `q` filtra por cuerpo o por título, sin distinguir mayúsculas;
      - `excerpt` es la primera línea no vacía, recortada a 80 caracteres;
      - una nota cuyo `media_id` ya no existe aparece con el título "Recurso eliminado".
- [ ] **Step 2:** `pnpm test src/pdf/annotationsRepo src/notes` → FALLA.
- [ ] **Step 3: Implementar.** En `listNotes` usar `LEFT JOIN media_items m ON 'media:' || m.id = n.key`.
- [ ] **Step 4:** `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat: repositorios de anotaciones y notas`.

### Task 3: Funciones puras: geometría y marcas

**Files:**
- Create: `inglesguide/src/pdf/geometry.ts`, `inglesguide/src/notes/stamps.ts`
- Test: `inglesguide/src/pdf/geometry.test.ts`, `inglesguide/src/notes/stamps.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // geometry.ts
  export const TEXT_SIZE = 0.014;
  toNorm(px: { x: number; y: number; w: number; h: number }, page: { w: number; h: number }): Rect   // limitado a 0..1
  rectFromDrag(a: { x: number; y: number }, b: { x: number; y: number }, page: { w: number; h: number }): Rect | null // null si el lado mayor < 4 px
  pct(r: Rect): { left: string; top: string; width: string; height: string }   // "12.5%"…
  // stamps.ts
  export type Stamp = { kind: "time"; seconds: number } | { kind: "page"; page: number };
  formatStamp(s: Stamp): string                 // 194 s → "[03:14]"; 3723 s → "[1:02:03]"; página 29 → "[p. 29]"
  insertStamp(text: string, caret: number, stamp: string): { text: string; caret: number }
  stampAt(text: string, pos: number): Stamp | null
  ```
- [ ] **Step 1: Tests (fallan)**
  - **`ida y vuelta píxeles↔0..1`:** `toNorm({x:100,y:200,w:50,h:20},{w:1000,h:2000})` → `[0.1,0.1,0.05,0.01]`. Con `pct` da `left: "10%"`. A una página del doble de tamaño, el mismo `Rect` produce los mismos porcentajes.
  - **Valores fuera de la página:** `toNorm` con `x:-10` o con un ancho que se sale → recortado a `0..1`.
  - **`rectFromDrag`:**
    - el orden de las esquinas no importa (arrastre hacia arriba a la izquierda);
    - un arrastre de 3×3 px → `null`.
  - **`formatStamp`:**
    - `{time, 194}` → `"[03:14]"`;
    - `{time, 3723}` → `"[1:02:03]"`;
    - `{page, 29}` → `"[p. 29]"`.
  - **`insertStamp`:**
    - en una línea vacía: `("", 0, "[03:14]")` → `{ text: "[03:14] ", caret: 8 }`;
    - en una línea con texto: `("hola", 4, "[03:14]")` → `{ text: "hola\n[03:14] ", caret: 13 }`.
  - **`stampAt`:**
    - `("ver [03:14] ahí", 6)` → `{time, 194}`;
    - en `"[1:02:03]"` → 3723;
    - en `"[p. 29]"` → `{page, 29}`;
    - una posición fuera de la marca → `null`;
    - `"[99:99]"` → `null` (los segundos deben ser < 60).
- [ ] **Step 2:** `pnpm test src/pdf/geometry src/notes/stamps` → FALLA.
- [ ] **Step 3: Implementar.** Formato de minutos: `MM` con 2 dígitos por debajo de una hora y `H:MM:SS` desde la hora. `stampAt` usa la regex `/\[(?:(\d+):)?(\d{1,2}):(\d{2})\]|\[p\. (\d+)\]/g` y busca la coincidencia que contiene `pos`.
- [ ] **Step 4:** `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat: geometría de anotaciones y marcas de tiempo/página`.

### Task 4: Capa de anotaciones en el lector

**Files:**
- Create: `inglesguide/src/pdf/AnnotationLayer.tsx`, `inglesguide/src/pdf/annotations.css`, `inglesguide/src/pdf/useAnnotationTools.ts` (estado de herramienta, color, ocultar y pila de deshacer)
- Modify: `inglesguide/src/pdf/PdfReader.tsx`, `inglesguide/src/pdf/pdf.css`
- Test: `inglesguide/src/pdf/AnnotationLayer.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`listAnnotations`, `createAnnotation`, `updateAnnotation`, `deleteAnnotation`, `restoreAnnotation`) y Task 3 (`toNorm`, `rectFromDrag`, `pct`, `TEXT_SIZE`).
- Produces:
  ```ts
  type Tool = "read" | "text" | "highlight";
  <AnnotationLayer mediaId={number} page={number} size={{ w: number; h: number }} tool={Tool} color={AnnColor} hideAnswers={boolean} undo={UndoStack} />
  interface UndoStack { push(entry: { undo: () => Promise<void> }): void; pop(): Promise<boolean>; clear(): void }
  useAnnotationTools(): { tool, setTool, color, setColor, hideAnswers, setHideAnswers, undo: UndoStack }
  ```
- [ ] **Step 1: Tests (fallan; render con `openMemoryDb` + `setDb`, `size={{w:600,h:800}}`)**
  - `en modo Texto un clic crea un campo enfocado`: al hacer pointerdown/clic en (60, 80) aparece un `textbox` "Respuesta" con foco y un `left` de `10%`. Escribir "has been raining" y hacer blur → `listAnnotations` tiene 1 anotación `text` con ese texto y `color: "ink"`.
  - `descarta cuadros vacíos o en blanco`: un cuadro nuevo con "   " y blur → 0 filas.
  - `modo Resaltar crea un rectángulo al arrastrar`: pointerdown (60,80), pointermove y pointerup (300,120) → 1 fila `highlight` con `color: "yellow"`.
  - `Supr borra y Ctrl+Z restaura`: en modo Leer, clic en un resaltado, `Delete` → 0 filas; `Ctrl+Z` → 1 fila con el mismo id.
  - `Ocultar respuestas oculta los cuadros, no los resaltados`.
  - `posiciona en porcentajes`: los estilos `left`/`top` terminan en `%` y no cambian al re-renderizar con `size={{w:1200,h:1600}}`.
  - `cambiar de página guarda el cuadro en edición`: escribir en un cuadro de la página 1 y re-renderizar con `page={2}` sin hacer blur → la página 1 tiene la anotación guardada.
  - `atajos ignorados mientras se escribe`: presionar `t` dentro de un cuadro no cambia la herramienta.
- [ ] **Step 2:** `pnpm test src/pdf/AnnotationLayer` → FALLA.
- [ ] **Step 3: Implementar**
  - **Capa:** un `div` absoluto encima del canvas, del mismo tamaño CSS. Define `--page-h` en px para que el texto use `font-size: calc(var(--page-h) * 0.014)`.
  - **Cuadros:** `textarea` con autoajuste. Al hacer blur se guardan `w` y `h` medidos como fracción de la página.
  - **Resaltados:** el tono al ~35 % con `mix-blend-mode: multiply`.
  - **Moverse:** un asa en el borde del cuadro o del resaltado seleccionado, en modo Leer.
  - **Visibilidad:** los bordes punteados aparecen solo al pasar el cursor o al seleccionar.
  - **Lector:**
    - la barra suma el grupo de herramientas Leer/Texto/Resaltar (iconos `MousePointer2`, `Type`, `Highlighter`, con `aria-pressed`), los 4 puntos de color (visibles solo en Resaltar, con `aria-label`) y el interruptor "Ocultar respuestas" (`Eye`/`EyeOff`);
    - envuelve el canvas en un contenedor `position: relative` con la capa;
    - pasa el tamaño CSS del viewport ya calculado;
    - los atajos `V`, `T`, `H`, `Supr` y `Ctrl+Z` se suman al `keydown` existente, respetando la regla de inputs;
    - `undo.clear()` se llama al cambiar de PDF.
- [ ] **Step 4:** `pnpm test` → verde. `pnpm tsc --noEmit` → limpio.
- [ ] **Step 5:** Commit `feat(pdf): anotaciones de texto y resaltado sobre la página`.

### Task 5: Recursos ocultos y abrir en un punto

**Files:**
- Modify: `inglesguide/src/nav/navStore.ts`, `inglesguide/src/pdf/PdfReader.tsx`, `inglesguide/src/player/PlayerView.tsx`, `inglesguide/src/today/coverInfo.ts`, `inglesguide/src/library/MissingFile.tsx` (o un nuevo `inglesguide/src/library/RemovedResource.tsx`)
- Test: `inglesguide/src/today/coverInfo.test.ts`, `inglesguide/src/nav/resolveLink.test.ts` (si cambia), `inglesguide/src/player/PlayerView.test.tsx` (crear)

**Interfaces:**
- Produces: `View` del reproductor `{ name: "player"; mediaId?: number; collectionId?: number; at?: number }`, y `<RemovedResource item={MediaItem} />`, que muestra el texto: "Este recurso fue quitado de la biblioteca. Vuelve a agregar su carpeta para abrirlo; sus respuestas y notas se conservan."
- [ ] **Step 1: Tests (fallan)**
  - `coverInfo de un recurso quitado` → `{ resource: título, verb: "Ver en Biblioteca", note: "Quitado de la biblioteca: vuelve a agregar su carpeta." }`.
  - `el reproductor empieza en "at"`: con `at: 42`, el elemento multimedia queda en `currentTime === 42` tras `loadedmetadata`, aunque `last_position` sea otro valor.
- [ ] **Step 2:** `pnpm test src/today/coverInfo src/player` → FALLA.
- [ ] **Step 3: Implementar**
  - `PdfReader` y `PlayerView`: si `item.removed`, muestran `RemovedResource` en lugar de intentar abrir el archivo. En el reproductor, solo si es el único ítem de la cola.
  - `PlayerView.onLoaded`: usa `at` si viene, una sola vez.
  - `coverInfo`: rama `removed`. El botón de la tapa con `verb: "Ver en Biblioteca"` navega a `{ name: "library" }`.
- [ ] **Step 4:** `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat: aviso de recurso quitado y abrir el reproductor en un tiempo`.

### Task 6: Panel de notas en el lector y el reproductor

**Files:**
- Create: `inglesguide/src/notes/NotesPanel.tsx`, `inglesguide/src/notes/notes.css`, `inglesguide/src/notes/useNoteEditor.ts` (carga, debounce, flush), `inglesguide/src/notes/pendingSaves.ts`
- Modify: `inglesguide/src/pdf/PdfReader.tsx`, `inglesguide/src/player/PlayerView.tsx`, `inglesguide/src/main.tsx`
- Test: `inglesguide/src/notes/NotesPanel.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`getNote`, `saveNote`, `noteKeyFor`), Task 3 (`formatStamp`, `insertStamp`, `stampAt`, `Stamp`).
- Produces:
  ```ts
  interface StampSource { now(): Stamp; jump(s: Stamp): void }   // "time" en el reproductor, "page" en el lector
  <NotesPanel resourceKey={string} resourceTitle={string} source={StampSource} onClose={() => void} />
  useNoteEditor(key: string): { body: string; setBody(v: string): void; status: "saved" | "saving"; flush(): Promise<void> }
  flushAllNotes(): Promise<void>   // pendingSaves.ts: guarda lo pendiente de todos los editores montados
  ```
- [ ] **Step 1: Tests (fallan)**
  - `autoguarda tras 800 ms`: con timers falsos, escribir "hola" y avanzar 800 ms → `getNote("media:1") === "hola"` y el estado "Guardado".
  - `guarda al desmontar antes del debounce`: escribir y desmontar a los 100 ms → guardado.
  - `cambiar de recurso guarda la nota saliente`: escribir "ep4" con `resourceKey="media:4"`, re-renderizar con `"media:5"` → `media:4 = "ep4"` y el textarea vacío. El encabezado dice "Notas · <título nuevo>".
  - `Insertar marca inserta el tiempo actual`: con `source.now() = {time,194}`, clic en "Insertar marca" (o `Ctrl+M` en el textarea) → el texto contiene `"[03:14] "` y el foco sigue en el textarea.
  - `Ctrl+clic en una marca salta`: con el body `"[p. 12] ver"`, Ctrl+clic con el caret en la posición 2 → `source.jump` se llama con `{page, 12}`. Un clic sin Ctrl no salta.
  - `pestaña General sin marcas`: en "General", "Insertar marca" está deshabilitado y el título dice "Las marcas se guardan en la nota de un recurso".
  - `flushAllNotes guarda lo pendiente`.
- [ ] **Step 2:** `pnpm test src/notes/NotesPanel` → FALLA.
- [ ] **Step 3: Implementar**
  - **Panel:**
    - columna derecha de `24rem` que empuja el contenido (grid en el lector y el reproductor);
    - pestañas "Este recurso" y "General" con `role="tablist"`;
    - `textarea` en Figtree;
    - el estado con `role="status"`;
    - la ayuda "Ctrl+clic en una marca para saltar a ese punto".
  - **Botón "Notas"** (`NotebookPen`, `aria-pressed`) en la barra del lector y del reproductor, también con `Ctrl+.`. El estado abierto o cerrado se guarda en `app_settings` con la clave `notes_panel_open`.
  - **Fuentes de marcas:**
    - lector: `now = {page: current}` y `jump = go(page)`;
    - reproductor: `now = {time: activeMediaTimeSec}` y `jump = media.currentTime = s`. La `resourceKey` es la de la pista actual.
  - **Cierre de ventana:** `main.tsx` agrega `flushAllNotes()` al `onCloseRequested`, junto al `stop()` del cronómetro (con `Promise.all`).
- [ ] **Step 4:** `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat(notes): panel de notas con autoguardado y marcas`.

### Task 7: Vista Cuaderno

**Files:**
- Create: `inglesguide/src/notes/NotebookView.tsx` (reusa `notes.css`)
- Modify: `inglesguide/src/nav/navStore.ts` (`{ name: "notebook"; key?: string }`), `inglesguide/src/App.tsx` (4ª pestaña "Cuaderno", icono `NotebookText`)
- Test: `inglesguide/src/notes/NotebookView.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`listNotes`), Task 3 (`stampAt`), Task 5 (`View` del reproductor con `at`), Task 6 (`useNoteEditor`).
- [ ] **Step 1: Tests (fallan)**
  - `lista General primero y luego los recursos por fecha`, con su título y el color de lomo (clase `tone-*`).
  - `buscar filtra la lista`.
  - `editar guarda` (vía `useNoteEditor`).
  - `Ctrl+clic en una marca abre el recurso en ese punto`:
    - `[p. 12]` en la nota de un PDF → `useNav.view` = `{pdf, mediaId, page: 12}`;
    - `[01:00]` en un audio → `{player, mediaId, at: 60}`.
  - `recurso quitado`: muestra "Quitado de la biblioteca", deshabilita "Abrir recurso" y Ctrl+clic no navega.
  - `estado vacío`: "Todavía no tomaste notas. Abre un PDF o un episodio y pulsa Notas."
- [ ] **Step 2:** `pnpm test src/notes/NotebookView` → FALLA.
- [ ] **Step 3: Implementar**
  - Dos columnas: la lista de 20 rem con buscador, y el editor con el título y un botón "Abrir recurso" a la derecha.
  - Debajo de 760 px, la lista queda arriba y el editor abajo.
  - El editor muestra la misma ayuda de Ctrl+clic.
- [ ] **Step 4:** `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat(notes): vista Cuaderno`.

### Task 8: Preview, revisión visual y cierre

**Files:**
- Modify: `inglesguide/src/dev/preview.ts`, `inglesguide/README.md`, `inglesguide/DESIGN.md` (sección de componentes nuevos), `inglesguide/src/today/TodayView.test.tsx` si hiciera falta
- [ ] **Step 1: Datos de preview**
  - En el PDF de muestra, página 1: respuestas "has been raining", "have been studying" y "has been working" sobre los huecos (ubicar con la imagen de la página), y un resaltado amarillo sobre el título.
  - Una nota `media:<ep4>` con 3 líneas y dos marcas `[01:10]` y `[03:14]`.
  - Una nota `general`.
- [ ] **Step 2: Capturas a 1440×900 y 390×844**
  - Se toman con `node <scratchpad>/cdp.mjs` o con `impeccable shot`, en `.impeccable/review/fase2/`.
  - Vistas: lector con anotaciones, lector con Notas abiertas, reproductor con Notas, Cuaderno, Cuaderno vacío.
  - Revisarlas y corregir todo en una tanda. Correr `impeccable detect --json --changed` → `[]`.
- [ ] **Step 3: DESIGN.md:** agregar Capa de anotaciones (tinta y resaltado), Panel de notas y Cuaderno en "Components", con los valores reales.
- [ ] **Step 4: README:** agregar el uso de anotaciones y notas, la lista de atajos, y que "Quitar carpeta" no borra nada.
- [ ] **Step 5: Verificación**
  - `pnpm test` → todo verde;
  - `pnpm tsc --noEmit` → limpio;
  - `pnpm build` → OK, y `dist/` sin `sample.*` ni sql.js;
  - `(cd src-tauri && cargo test)` → verde.
- [ ] **Step 6:** Commit `docs: cierre de la fase 2`.

### Task 9: Modo oscuro (pedido del usuario durante la ejecución)

**Files:**
- Create: `inglesguide/src/ui/theme.ts`, `inglesguide/src/ui/ThemeToggle.tsx`
- Modify: `inglesguide/src/styles/app.css` (tokens oscuros), los CSS de vistas que usan colores literales, `inglesguide/src/App.tsx`, `inglesguide/src/main.tsx`, `inglesguide/DESIGN.md`
- Test: `inglesguide/src/ui/theme.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type ThemePref = "system" | "light" | "dark";
  resolveTheme(pref: ThemePref, systemDark: boolean): "light" | "dark"
  applyTheme(theme: "light" | "dark"): void   // document.documentElement.dataset.theme
  ```
- [ ] **Step 1: Tests (fallan):** `resolveTheme("system", true) === "dark"`; `("light", true) === "light"`; `("dark", false) === "dark"`; `applyTheme("dark")` pone `data-theme="dark"` en `<html>`.
- [ ] **Step 2:** `pnpm test src/ui/theme` → FALLA.
- [ ] **Step 3: Implementar**
  - **Preferencia:** se guarda en `app_settings` con la clave `theme`, por defecto `"system"`. Sigue a `prefers-color-scheme` en vivo mientras la preferencia sea `system`. Se aplica antes del primer render en `main.tsx`.
  - **Control:** un botón con menú en la barra superior, a la derecha y antes del cronómetro, con los iconos `Sun`/`Moon`/`Monitor` y `aria-label="Tema"`. Elige entre Sistema, Claro y Oscuro.
  - **Tokens:** `:root[data-theme="dark"]` redefine:
    - `--paper` (marino muy oscuro, ~#0f1726), `--shelf`, `--shelf-2`, `--line`, `--line-strong`;
    - `--ink` y `--ink-2` (texto claro, ~#e6ebf3), `--muted`, `--faint`;
    - `--danger`, `--danger-tint` y `--shadow-*` (más profundas);
    - `color-scheme: dark`;
    - los `--tone-tint` de cada tono, versiones oscuras.
  - **Colores de lomo:** se mantienen, porque son la identidad. Solo se ajusta `--on-tone` donde el contraste lo pida.
  - **El "ink plank" del estante** debe seguir viéndose: en oscuro usa un tono claro-medio, a través de un token `--plank`.
  - **Botón primario:** en oscuro pasa a fondo claro con texto oscuro.
  - **Página del PDF:** queda blanca, porque es el papel del libro, y las anotaciones mantienen sus colores. El fondo alrededor usa `--shelf-2`.
  - **Colores literales:** reemplazar en los CSS de vistas los literales (`#fff`, `#f0c9c6`, `#8a6800`, `#0b1220`…) por tokens.
- [ ] **Step 4:** Capturas en oscuro de Hoy, Rutina, Biblioteca, lector, reproductor y Cuaderno. Verificar contraste ≥ 4.5:1 en el texto. `pnpm test` → verde.
- [ ] **Step 5:** Commit `feat(ui): modo oscuro con preferencia del sistema`.
