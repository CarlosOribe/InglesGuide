# InglesGuide — Fase 1 (Base usable) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una app de escritorio Tauri que ya sirve para estudiar cada día: biblioteca local por carpetas, rutina semanal en Markdown con `@enlaces`, checklist del día con cronómetro, lector PDF que recuerda la página y reproductor local con cola por carpeta.

**Architecture:** Rust (Tauri v2) solo hace lo que el navegador no puede: escanear disco, comprobar si existen rutas y abrir el protocolo de assets a carpetas elegidas. Toda la lógica de datos vive en TypeScript sobre una interfaz `Db` mínima con dos adaptadores: `tauri-plugin-sql` en la app y `node:sqlite` en los tests, de modo que **el mismo código de repositorios y migraciones** corre en ambos. La UI es React + Zustand, sin router: una store `nav` decide qué vista se muestra.

**Tech Stack:** Tauri v2 (Rust 1.100), React 19, TypeScript, Vite, Zustand, `@tauri-apps/plugin-sql`, `@tauri-apps/plugin-dialog`, `pdfjs-dist`, `walkdir` (Rust), Vitest + Testing Library, `cargo test`. Node 26, pnpm 12.

**Spec:** `resumen-proyecto/contexto-proyecto.md`

## Fases del proyecto (este plan cubre solo la Fase 1)

| Fase | Contenido (secciones del spec) | Plan |
|---|---|---|
| **1. Base usable** | 2.1 rutinas + autocompletado, 2.2 checklist + cronómetro, 2.3 biblioteca, 2.4 lector PDF (sin anotaciones), 2.5 reproductor local básico | este documento |
| 2. Anotaciones y notas | 2.4 capa de anotaciones `0..1`, 2.6 cuaderno con `[MM:SS]` | plan propio al terminar la fase 1 |
| 3. Anki | 2.7 AnkiConnect, repaso, autocompletado de tarea, captura de tarjetas, puente desde notas | plan propio |
| 4. Herramientas del reproductor + YouTube | 2.5 bucle A–B, velocidades, `yt-dlp`, puente HTTP `127.0.0.1` | plan propio |
| 5. Hábitos | 2.8 mapa 84 días, racha con umbral, distribución semanal | plan propio |

Cada fase deja la app funcionando. Las tablas de cada fase se crean en su propia migración.

## Global Constraints

- **No destructivo:** la app nunca copia, mueve, renombra ni escribe archivos del usuario. Solo guarda rutas y metadatos en SQLite. Ningún comando Rust abre archivos del usuario en modo escritura.
- **$0 y local:** sin APIs pagas ni servidores externos; la base es un único archivo `inglesguide-v2.db` en el directorio de datos de la app.
- **Linux primero:** `WEBKIT_DISABLE_DMABUF_RENDERER=1` se fija al inicio de `main.rs` en Linux, antes de construir Tauri.
- Proyecto en `/home/carlos/Proyectos/InglesGuideClaude/inglesguide/`; identificador Tauri `com.inglesguide.app`; nombre visible `InglesGuide`.
- Gestor de paquetes: `pnpm`. Node ≥ 22 (se usa `node:sqlite` en tests).
- SQL siempre con placeholders `?` (válidos en sqlx-sqlite y `node:sqlite`). Nunca interpolar strings en SQL.
- Al abrir la base: `PRAGMA journal_mode = WAL;` y `PRAGMA busy_timeout = 5000;`.
- Inserciones masivas en `INSERT ... VALUES (...), (...)` por bloques de **50** filas.
- Días de la semana: `0 = Lunes … 6 = Domingo` en toda la app (no el `getDay()` de JS, donde 0 es domingo).
- Fechas de día: `YYYY-MM-DD` en **hora local** (nunca `toISOString()`, que es UTC).
- Extensiones aceptadas (sin distinguir mayúsculas): `pdf` → `pdf`; `mp4 mkv webm` → `video_local`; `mp3 m4a wav` → `audio_local`.
- Escaneo: `spawn_blocking`, `follow_links(false)`, saltar carpetas que empiezan por `.` y `node_modules`, `target`; profundidad máxima **8**, máximo **5000** archivos por escaneo.
- Estado global con selectores granulares: el cronómetro (`elapsedSeconds`) y el tiempo de reproducción viven en micro-componentes; ninguna vista grande se suscribe a la store completa.
- Selección: un solo sentido de sincronización (store global → vista). Ningún par de `useEffect` se escribe mutuamente.
- Errores al reproducir un archivo local nunca disparan un respaldo de YouTube.

## Review Focus

1. **Fin de semana y zona horaria:** un domingo a las 23:30 la rutina del día debe ser la del domingo, no la del lunes ni la del sábado. Test en Task 5 (`dayOfWeek`) y Task 6.
2. **Editar la rutina a mitad del día:** guardar la plantilla activa no debe resetear tareas ya completadas hoy ni duplicarlas. Test en Task 6.
3. **Nombres de mazo y carpeta raros:** un mazo `Inglés::Phrasal verbs` (espacios y `::`) y una carpeta con `%` o `_` en el nombre (p. ej. `Audio_100%`) deben funcionar. Tests en Task 5 (link con comillas) y Task 4 (`removeFolder` con `LIKE` escapado).
4. **Extensiones en mayúsculas y symlinks en bucle:** `CAP1.PDF` debe indexarse; un symlink que apunta a su carpeta padre no debe colgar el escaneo. Tests en Task 3.
5. **Archivo movido:** un PDF movido queda `is_missing = 1` (no se borra) y al relocalizar conserva su `id` y su última página. Test en Task 4.

---

### Task 1: Esqueleto Tauri + React + tests funcionando

**Files:**
- Create (con `pnpm create tauri-app`, plantilla React + TypeScript): `inglesguide/` completo
- Modify: `inglesguide/src-tauri/src/main.rs`
- Modify: `inglesguide/src-tauri/tauri.conf.json`
- Create: `inglesguide/vitest.config.ts`, `inglesguide/src/smoke.test.ts`
- Create: `/home/carlos/Proyectos/InglesGuideClaude/.gitignore`

**Interfaces:**
- Produces: proyecto que compila con `pnpm tauri dev`; `pnpm test` y `cargo test` funcionan.

- [ ] **Step 1:** `git init` en `/home/carlos/Proyectos/InglesGuideClaude`. `.gitignore` con `node_modules/`, `dist/`, `inglesguide/src-tauri/target/`.
- [ ] **Step 2:** `cd /home/carlos/Proyectos/InglesGuideClaude && pnpm create tauri-app inglesguide --template react-ts --manager pnpm --identifier com.inglesguide.app`, luego `pnpm install`.
- [ ] **Step 3:** Instalar: `pnpm add zustand pdfjs-dist @tauri-apps/plugin-sql @tauri-apps/plugin-dialog` y `pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom`. En Rust: `cargo add tauri-plugin-sql --features sqlite`, `cargo add tauri-plugin-dialog walkdir`, `cargo add tokio --features rt`, y `cargo add --dev tempfile`. Registrar los dos plugins en `lib.rs`; añadir `sql:default`, `dialog:default` a `src-tauri/capabilities/default.json`.
- [ ] **Step 4:** En `main.rs`, antes de `inglesguide_lib::run()`:
  ```rust
  #[cfg(target_os = "linux")]
  std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1"); // evita ventana gris en Wayland (canvas + video)
  ```
  (En Rust 2024 `set_var` es `unsafe`: envolverlo en `unsafe { }` con ese mismo comentario.)
- [ ] **Step 5:** En `tauri.conf.json`: `app.security.assetProtocol = { "enable": true, "scope": [] }` (el alcance se abre en runtime, Task 3) y `productName: "InglesGuide"`. Añadir `protocol-asset` a las features de `tauri` en `Cargo.toml`.
- [ ] **Step 6:** `vitest.config.ts` con `environment: 'jsdom'`, `setupFiles` que importe `@testing-library/jest-dom/vitest`. Script `"test": "vitest run"`. Test humo `smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 7:** Verificar: `pnpm test` → 1 passed; `cd src-tauri && cargo test` → ok; `pnpm tauri dev` abre la ventana sin pantalla gris.
- [ ] **Step 8:** Commit `chore: esqueleto Tauri v2 + React + Vitest`.

---

### Task 2: Capa `Db`, migraciones y esquema de la fase 1

**Files:**
- Create: `src/db/db.ts`, `src/db/tauriDb.ts`, `src/db/migrate.ts`, `src/db/schema.ts`, `src/db/index.ts`
- Create: `src/test/nodeDb.ts`
- Test: `src/db/migrate.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // src/db/db.ts
  export interface Db {
    select<T>(sql: string, params?: unknown[]): Promise<T[]>;
    execute(sql: string, params?: unknown[]): Promise<{ rowsAffected: number; lastInsertId: number }>;
  }
  // src/db/migrate.ts
  export interface Migration { version: number; name: string; statements: string[] }
  export function migrate(db: Db, migrations: Migration[]): Promise<number>; // devuelve cuántas aplicó
  // src/db/schema.ts
  export const MIGRATIONS: Migration[];
  // src/db/tauriDb.ts
  export function openTauriDb(): Promise<Db>; // Database.load('sqlite:inglesguide.db') + PRAGMAs + migrate
  // src/db/index.ts
  export function getDb(): Db; export function setDb(db: Db): void;
  // src/test/nodeDb.ts
  export function openMemoryDb(): Promise<Db>; // DatabaseSync(':memory:') + migrate(MIGRATIONS)
  ```

- [ ] **Step 1: Tests que fallan** en `migrate.test.ts`:
  - `aplica todas las migraciones una vez`: `migrate(db, MIGRATIONS)` devuelve `MIGRATIONS.length`; una segunda llamada devuelve `0`.
  - `registra versiones en _migrations`: `select('SELECT version FROM _migrations ORDER BY version')` → `[{version: 1}]`.
  - `crea las tablas de la fase 1`: `sqlite_master` contiene `media_items, collections, collection_items, routine_templates, routine_blocks, daily_entries, study_sessions, app_settings`.
  - `rechaza un kind inválido`: insertar `media_items` con `kind = 'foo'` lanza error.
- [ ] **Step 2:** `pnpm test src/db` → FAIL (módulos no existen).
- [ ] **Step 3:** Implementar. Notas que el implementador no puede deducir:
  - `migrate` crea `_migrations(version INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)`, ejecuta cada statement con `execute` y registra la versión al final. Sin `BEGIN/COMMIT`: el pool de `tauri-plugin-sql` puede repartir statements entre conexiones distintas. `// shortcut: migraciones sin transacción, usar CREATE ... IF NOT EXISTS; mover a migraciones Rust si alguna deja de ser idempotente`.
  - Adaptador node: `select` → `prepare(sql).all(...params)`; `execute` → `prepare(sql).run(...params)` mapeando `changes`/`lastInsertRowid` a `rowsAffected`/`lastInsertId` (convertir a `Number`).
  - Esquema (migración 1, todo con `IF NOT EXISTS`):
    - `media_items(id INTEGER PK, kind TEXT NOT NULL CHECK(kind IN ('pdf','video_local','audio_local','youtube')), title TEXT NOT NULL, path TEXT NOT NULL UNIQUE, folder TEXT, last_position REAL NOT NULL DEFAULT 0, total_units REAL, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_progress','done')), is_missing INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`
    - `collections(id INTEGER PK, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('folder','manual')), description TEXT, UNIQUE(kind, description))`
    - `collection_items(collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE, media_id INTEGER NOT NULL REFERENCES media_items(id) ON DELETE CASCADE, position INTEGER NOT NULL, PRIMARY KEY(collection_id, media_id))`
    - `routine_templates(id INTEGER PK, name TEXT NOT NULL UNIQUE, markdown TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 0)`
    - `routine_blocks(id INTEGER PK, template_id INTEGER NOT NULL REFERENCES routine_templates(id) ON DELETE CASCADE, day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6), time TEXT, title TEXT NOT NULL, link_kind TEXT, link_target TEXT, link_anchor TEXT, block_key TEXT NOT NULL, position INTEGER NOT NULL)`
    - `daily_entries(id INTEGER PK, date TEXT NOT NULL, template_id INTEGER, block_key TEXT, source TEXT NOT NULL CHECK(source IN ('routine','quick')), time TEXT, title TEXT NOT NULL, link_kind TEXT, link_target TEXT, link_anchor TEXT, completed INTEGER NOT NULL DEFAULT 0, completed_at TEXT, seconds_spent INTEGER NOT NULL DEFAULT 0, UNIQUE(date, template_id, block_key))`
    - `study_sessions(id INTEGER PK, entry_id INTEGER REFERENCES daily_entries(id) ON DELETE SET NULL, activity TEXT NOT NULL CHECK(activity IN ('pdf','video','audio','anki','custom')), started_at TEXT NOT NULL, seconds INTEGER NOT NULL)`
    - `app_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)` (valor en JSON)
  - `openTauriDb` y `openMemoryDb` ejecutan `PRAGMA foreign_keys = ON` además de los dos PRAGMAs globales (WAL no aplica a `:memory:`, se ignora).
- [ ] **Step 4:** `pnpm test src/db` → PASS.
- [ ] **Step 5:** En `main.tsx`: `await openTauriDb()` → `setDb(db)` antes de montar `<App/>`. `pnpm tauri dev` arranca y crea `inglesguide-v2.db`.
- [ ] **Step 6:** Commit `feat(db): interfaz Db compartida app/tests y esquema fase 1`.

---

### Task 3: Comandos Rust — escaneo, existencia de rutas y alcance de assets

**Files:**
- Create: `src-tauri/src/scan.rs`
- Modify: `src-tauri/src/lib.rs`
- Create: `src/lib/tauriCommands.ts`

**Interfaces:**
- Produces (Rust, expuestos con `#[tauri::command]`):
  ```rust
  #[derive(serde::Serialize)] pub struct ScannedFile { pub path: String, pub folder: String, pub name: String, pub kind: String }
  pub fn scan_dir(root: &Path, max_depth: usize, max_files: usize) -> Vec<ScannedFile>; // pura, testeable
  async fn scan_folder(path: String) -> Result<Vec<ScannedFile>, String>; // spawn_blocking(scan_dir(.., 8, 5000))
  fn paths_exist(paths: Vec<String>) -> Vec<bool>;
  fn allow_asset_path(app: AppHandle, path: String, is_dir: bool) -> Result<(), String>; // asset_protocol_scope().allow_directory(path, true) | allow_file
  ```
- Produces (TS, `src/lib/tauriCommands.ts`):
  ```ts
  export interface ScannedFile { path: string; folder: string; name: string; kind: 'pdf' | 'video_local' | 'audio_local' }
  export const scanFolder: (path: string) => Promise<ScannedFile[]>;
  export const pathsExist: (paths: string[]) => Promise<boolean[]>;
  export const allowAssetPath: (path: string, isDir: boolean) => Promise<void>;
  ```

- [ ] **Step 1: Tests que fallan** (`#[cfg(test)]` en `scan.rs`, usando `tempfile::tempdir`):
  - `indexa_extensiones_sin_importar_mayusculas`: `a.pdf`, `CAP1.PDF`, `b.Mp3`, `c.mkv`, `notas.txt` → 4 resultados con kinds `pdf, pdf, audio_local, video_local`.
  - `salta_ocultas_y_pesadas`: archivos en `.git/x.pdf`, `node_modules/y.pdf`, `target/z.pdf` → 0 resultados.
  - `no_sigue_symlinks_en_bucle`: `sub/loop -> ..` (std::os::unix::fs::symlink) + `sub/a.pdf` → termina y devuelve 1.
  - `respeta_limites`: 10 PDFs con `max_files = 3` → 3; PDF a profundidad 3 con `max_depth = 2` → no aparece.
  - `paths_exist_mezcla`: `[existente, "/no/existe"]` → `[true, false]`.
- [ ] **Step 2:** `cargo test scan` → FAIL.
- [ ] **Step 3:** Implementar con `walkdir::WalkDir::new(root).follow_links(false).max_depth(max_depth)` + `filter_entry` (descartar nombres que empiezan por `.` excepto la raíz, y `node_modules`/`target`), clasificar con `entry.file_type().is_file()` y la extensión en minúsculas, cortar con `.take(max_files)`. `folder` = ruta del padre. Registrar los tres comandos en `invoke_handler`.
- [ ] **Step 4:** `cargo test scan` → PASS.
- [ ] **Step 5:** Wrappers TS con `invoke('scan_folder', { path })`, etc.
- [ ] **Step 6:** Commit `feat(rust): escaneo acotado de carpetas y alcance de assets en runtime`.

---

### Task 4: Repositorio de biblioteca y listas por carpeta

**Files:**
- Create: `src/library/libraryRepo.ts`, `src/library/naturalSort.ts`
- Test: `src/library/libraryRepo.test.ts`

**Interfaces:**
- Consumes: `Db`, `openMemoryDb` (Task 2); `ScannedFile` (Task 3).
- Produces:
  ```ts
  export type MediaKind = 'pdf' | 'video_local' | 'audio_local' | 'youtube';
  export interface MediaItem { id: number; kind: MediaKind; title: string; path: string; folder: string | null;
    last_position: number; total_units: number | null; status: 'new' | 'in_progress' | 'done'; is_missing: 0 | 1 }
  export interface Collection { id: number; name: string; kind: 'folder' | 'manual'; description: string | null }
  export const naturalCompare: (a: string, b: string) => number; // Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare
  export function importScan(db: Db, files: ScannedFile[]): Promise<void>;
  export function rebuildFolderCollections(db: Db): Promise<void>;
  export function listMedia(db: Db, f?: { kind?: MediaKind | 'av'; q?: string }): Promise<MediaItem[]>;
  export function listCollections(db: Db): Promise<Collection[]>;
  export function collectionItems(db: Db, collectionId: number): Promise<MediaItem[]>; // ordenados por position
  export function getMedia(db: Db, id: number): Promise<MediaItem | null>;
  export function refreshMissing(db: Db, exists: (paths: string[]) => Promise<boolean[]>): Promise<void>;
  export function relocate(db: Db, id: number, newPath: string): Promise<void>;
  export function removeFolder(db: Db, folder: string): Promise<void>;
  export function setProgress(db: Db, id: number, lastPosition: number, totalUnits?: number): Promise<void>;
  export function getSetting<T>(db: Db, key: string, fallback: T): Promise<T>;
  export function setSetting(db: Db, key: string, value: unknown): Promise<void>;
  ```

- [ ] **Step 1: Tests que fallan:**
  - `importScan es idempotente`: importar los mismos 3 archivos dos veces → `listMedia` devuelve 3; `title` = nombre sin extensión.
  - `importScan inserta por lotes de 50`: importar 120 archivos con un `Db` espía → exactamente 3 llamadas a `execute` que empiezan por `INSERT`.
  - `importScan reactiva faltantes`: un ítem con `is_missing = 1` reimportado queda `is_missing = 0`.
  - `listas por carpeta en orden natural`: audios `ep10.mp3, ep2.mp3, ep1.mp3` en `/c/Podcast` → una colección `kind='folder'`, `name='Podcast'`, `description='/c/Podcast'`, y `collectionItems` en orden `ep1, ep2, ep10`. Los PDFs no generan colecciones.
  - `refreshMissing marca sin borrar`: con `exists` que devuelve `false` para uno → ese queda `is_missing = 1` y sigue en `listMedia`.
  - `relocate conserva id y progreso`: `setProgress(id, 29)` → `relocate(id, '/nuevo/a.pdf')` → mismo `id`, `last_position = 29`, `path` nuevo, `folder = '/nuevo'`, `is_missing = 0`.
  - `removeFolder escapa LIKE`: ítems en `/m/Audio_100%/a.mp3` y `/m/AudioX100Z/b.mp3`; `removeFolder('/m/Audio_100%')` borra solo el primero y su colección.
  - `listMedia filtra`: `kind: 'av'` devuelve video + audio; `q: 'unit'` busca en `title` y `path` sin distinguir mayúsculas.
- [ ] **Step 2:** `pnpm test src/library` → FAIL.
- [ ] **Step 3:** Implementar. `importScan` usa `INSERT ... VALUES (...),(...) ON CONFLICT(path) DO UPDATE SET is_missing = 0` en bloques de 50. `removeFolder` usa `path LIKE ? ESCAPE '\'` con `%`, `_` y `\` escapados más el sufijo `/%`. `rebuildFolderCollections` reemplaza los ítems de cada colección de carpeta (borrar + insertar por lotes) y elimina colecciones de carpeta sin ítems.
- [ ] **Step 4:** `pnpm test src/library` → PASS.
- [ ] **Step 5:** Commit `feat(library): catálogo referenciado, listas por carpeta y relocalización`.

---

### Task 5: Parser de rutina Markdown y enlaces `@`

**Files:**
- Create: `src/routine/parseRoutine.ts`, `src/routine/dates.ts`
- Test: `src/routine/parseRoutine.test.ts`, `src/routine/dates.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type LinkKind = 'anki' | 'pdf' | 'video' | 'audio' | 'playlist' | 'seccion' | 'libre';
  export interface StudyLink { kind: LinkKind; target: string | null; anchor: string | null } // anchor: 'last' | 'p29' | null
  export interface ParsedBlock { dayOfWeek: number; time: string | null; title: string; link: StudyLink | null; blockKey: string; position: number }
  export interface ParseResult { blocks: ParsedBlock[]; errors: { line: number; message: string }[] }
  export function parseLink(token: string): StudyLink | null;
  export function parseRoutine(markdown: string): ParseResult;
  // dates.ts
  export function localDate(d?: Date): string;          // 'YYYY-MM-DD' local
  export function dayOfWeek(date: string): number;      // 0 = Lunes … 6 = Domingo
  export const DAY_LABELS: readonly ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  ```

**Formato de rutina** (decisión de este plan; el spec no fija cómo se indica el día):
```markdown
## Lun–Vie
- [ ] 09:30 Gramática Unidad 14 @pdf:12#last
- [ ] 10:00 Repaso @anki:"Inglés::Phrasal verbs"
## Sáb
- [ ] Podcast @playlist:3
## Lun–Dom
- [ ] Leer 10 min @libre
```
- Un encabezado `##` fija los días de las tareas que siguen: un día (`Lun`), un rango (`Lun–Vie`, guion largo o `-`) o `Lun–Dom`. Acentos opcionales (`Mie`, `Sab`).
- Tarea: `- [ ]` + hora opcional `HH:MM` + título + un `@enlace` opcional **al final de la línea**.
- Enlace: `@kind:target#anchor`; `target` entre comillas si tiene espacios. `@libre` sin target.
- `blockKey` = `${dayOfWeek}|${time ?? ''}|${title}|${kind}:${target}#${anchor}` y, si se repite en el mismo día, sufijo `|2`, `|3`…

- [ ] **Step 1: Tests que fallan:**
  - `parseLink`: `'@pdf:12#last'` → `{kind:'pdf', target:'12', anchor:'last'}`; `'@pdf:12#p29'` → anchor `'p29'`; `'@anki:"Inglés::Phrasal verbs"'` → target `'Inglés::Phrasal verbs'`; `'@libre'` → `{kind:'libre', target:null, anchor:null}`; `'@foo:1'` → `null`.
  - `rango expande días`: la rutina de ejemplo da 2 tareas × 5 días (0..4) + 1 el sábado (5) + 1 × 7 → 18 bloques.
  - `hora opcional`: `- [ ] Podcast @playlist:3` → `time: null`, `title: 'Podcast'`.
  - `tarea antes de encabezado`: produce un error con su número de línea y no un bloque.
  - `enlace desconocido`: `@foo:1` → error en esa línea; la tarea se conserva con `link: null`.
  - `blockKey único`: dos líneas idénticas bajo `## Lun` → claves distintas que terminan igual salvo `|2`.
  - `dayOfWeek`: `'2026-12-06'` (domingo) → 6; `'2026-12-07'` → 0.
  - `localDate`: `new Date(2026, 11, 6, 23, 30)` → `'2026-12-06'` (no el día siguiente aunque en UTC ya lo sea).
- [ ] **Step 2:** `pnpm test src/routine` → FAIL.
- [ ] **Step 3:** Implementar. `dayOfWeek` construye `new Date(y, m - 1, d)` y devuelve `(getDay() + 6) % 7`.
- [ ] **Step 4:** `pnpm test src/routine` → PASS.
- [ ] **Step 5:** Commit `feat(routine): parser de rutina Markdown con enlaces @`.

---

### Task 6: Perfiles de rutina y materialización del día

**Files:**
- Create: `src/routine/routineRepo.ts`
- Test: `src/routine/routineRepo.test.ts`

**Interfaces:**
- Consumes: `parseRoutine`, `dayOfWeek` (Task 5); `Db` (Task 2).
- Produces:
  ```ts
  export interface RoutineTemplate { id: number; name: string; markdown: string; is_active: 0 | 1 }
  export interface DailyEntry { id: number; date: string; source: 'routine' | 'quick'; time: string | null; title: string;
    link_kind: LinkKind | null; link_target: string | null; link_anchor: string | null;
    completed: 0 | 1; seconds_spent: number }
  export function listTemplates(db: Db): Promise<RoutineTemplate[]>;
  export function createTemplate(db: Db, name: string, markdown?: string): Promise<number>;
  export function saveTemplate(db: Db, id: number, markdown: string, today: string): Promise<ParseResult>;
  export function activateTemplate(db: Db, id: number, today: string): Promise<void>;
  export function materializeDay(db: Db, date: string): Promise<void>;
  export function entriesFor(db: Db, date: string): Promise<DailyEntry[]>; // orden: time NULLS LAST, luego id
  export function blocksForDay(db: Db, dayOfWeek: number): Promise<ParsedBlock[]>; // vista "otros días" de la plantilla activa
  export function addQuickTask(db: Db, date: string, title: string, link?: StudyLink | null): Promise<number>;
  export function setCompleted(db: Db, entryId: number, completed: boolean): Promise<void>;
  ```
- Regla única para "reemplazar pendientes": `DELETE FROM daily_entries WHERE date = ? AND source = 'routine' AND completed = 0`, luego `materializeDay`. La usan `activateTemplate` y `saveTemplate` (solo si la plantilla guardada es la activa).

- [ ] **Step 1: Tests que fallan:**
  - `materializeDay es idempotente`: plantilla activa con 2 tareas el lunes; `materializeDay('2026-12-07')` dos veces → 2 entradas.
  - `no resetea completadas`: completar una, volver a materializar → sigue `completed = 1`.
  - `cambio de perfil conserva completadas y rápidas`: A activo, 1 de 2 completada, 1 tarea rápida; `activateTemplate(B)` → quedan la completada de A, la rápida y las de B; la pendiente de A desaparece.
  - `editar la plantilla activa no duplica`: completar "Gramática", `saveTemplate` con el mismo texto + una línea nueva → "Gramática" aparece una sola vez y completada, la nueva aparece pendiente.
  - `solo una plantilla activa`: activar B deja A con `is_active = 0`.
  - `domingo usa los bloques de Dom`: plantilla con `## Dom` → `materializeDay('2026-12-06')` crea esa tarea; `## Lun` no.
  - `blocksForDay` devuelve los bloques del día pedido de la plantilla activa sin crear entradas.
- [ ] **Step 2:** `pnpm test src/routine` → FAIL.
- [ ] **Step 3:** Implementar. `saveTemplate` guarda el markdown, reemplaza `routine_blocks` (borrar + insertar por lotes) y devuelve el `ParseResult` para que la UI muestre errores. `materializeDay` usa `INSERT OR IGNORE` sobre `UNIQUE(date, template_id, block_key)`. Si no hay plantillas, `createTemplate('Rutina Principal')` la crea y activa la primera.
- [ ] **Step 4:** `pnpm test src/routine` → PASS.
- [ ] **Step 5:** Commit `feat(routine): perfiles y materialización idempotente del día`.

---

### Task 7: Cronómetro y sesiones de estudio

**Files:**
- Create: `src/timer/timerStore.ts`, `src/timer/sessionsRepo.ts`, `src/timer/TimerDisplay.tsx`
- Test: `src/timer/sessionsRepo.test.ts`, `src/timer/timerStore.test.ts`

**Interfaces:**
- Consumes: `DailyEntry`, `LinkKind` (Tasks 5–6).
- Produces:
  ```ts
  export type Activity = 'pdf' | 'video' | 'audio' | 'anki' | 'custom';
  export function activityFor(kind: LinkKind | null): Activity; // pdf→pdf, video→video, audio|playlist→audio, anki→anki, resto→custom
  export function recordSession(db: Db, s: { entryId: number | null; activity: Activity; startedAt: string; seconds: number }): Promise<void>;
  // timerStore (zustand)
  interface TimerState { entryId: number | null; activity: Activity | null; startedAtMs: number | null; elapsedSeconds: number;
    start(entryId: number, activity: Activity): void; stop(): Promise<void>; tick(): void }
  export const useTimer: UseBoundStore<StoreApi<TimerState>>;
  export function TimerDisplay(): JSX.Element; // único componente suscrito a elapsedSeconds
  ```

- [ ] **Step 1: Tests que fallan:**
  - `recordSession acumula`: dos sesiones de 60 y 30 s para la misma entrada → `seconds_spent = 90` y 2 filas en `study_sessions`.
  - `sesiones < 5 s se descartan`: `seconds: 3` no crea fila. (Evita ruido por clics accidentales.)
  - `start con otro activo guarda el anterior`: `vi.useFakeTimers()`, `start(1)`, avanzar 120 s, `start(2)` → se registró una sesión de 120 s para la entrada 1 y el activo es 2.
  - `activityFor('playlist')` → `'audio'`; `activityFor(null)` → `'custom'`.
- [ ] **Step 2:** `pnpm test src/timer` → FAIL.
- [ ] **Step 3:** Implementar. `elapsedSeconds` se calcula de `Date.now() - startedAtMs` en `tick` (un `setInterval` de 1 s montado en `TimerDisplay`), no sumando de a 1, para no derivar si la ventana se suspende.
- [ ] **Step 4:** `pnpm test src/timer` → PASS.
- [ ] **Step 5:** Commit `feat(timer): cronómetro aislado y registro de sesiones`.

---

### Task 8: Navegación, resolución de enlaces y vista "Hoy"

**Files:**
- Create: `src/nav/navStore.ts`, `src/nav/resolveLink.ts`
- Create: `src/today/TodayView.tsx`
- Modify: `src/App.tsx`
- Test: `src/nav/resolveLink.test.ts`, `src/today/TodayView.test.tsx`

**Interfaces:**
- Consumes: Tasks 4–7.
- Produces:
  ```ts
  export type View =
    | { name: 'today' } | { name: 'routine' } | { name: 'library'; kind?: MediaKind | 'av' }
    | { name: 'pdf'; mediaId: number; page: 'last' | number }
    | { name: 'player'; mediaId?: number; collectionId?: number }
    | { name: 'unavailable'; reason: string };
  export const useNav: UseBoundStore<StoreApi<{ view: View; go(v: View): void }>>;
  export function resolveLink(link: StudyLink): View | null;
  ```
- `resolveLink`: `pdf` → `{pdf, mediaId, page: anchor==='last'||!anchor ? 'last' : Number(anchor.slice(1))}`; `video|audio` → `{player, mediaId}`; `playlist` → `{player, collectionId}`; `seccion:pdfs` → `{library, kind:'pdf'}`, `seccion:videos` → `{library, kind:'av'}`; `anki` → `{unavailable, reason: 'La integración con Anki llega en la fase 3'}`; `libre` → `null`.

- [ ] **Step 1: Tests que fallan:**
  - `resolveLink` con los casos de arriba, más `@pdf:12#p29` → `page: 29`.
  - `TodayView` (con `setDb(await openMemoryDb())` y una plantilla de prueba): muestra las tareas de hoy ordenadas por hora; marcar el checkbox persiste `completed = 1`; "Agregar tarea rápida" con título crea una entrada `source='quick'`; el selector `Lun…Dom` muestra `blocksForDay` de otro día sin checkboxes y un botón "Volver a hoy"; "Empezar" en una tarea `@pdf` llama `useTimer.start` y `useNav.go({name:'pdf', ...})`.
- [ ] **Step 2:** `pnpm test src/nav src/today` → FAIL.
- [ ] **Step 3:** Implementar `TodayView` (llama `materializeDay(getDb(), localDate())` al montar y al recuperar el foco de la ventana, para cubrir el cambio de día con la app abierta). `App.tsx`: barra con Hoy / Rutina / Biblioteca + `<TimerDisplay/>`, y un `switch (view.name)` que renderiza la vista. `useNav` se usa con selector: `useNav(s => s.view)`.
- [ ] **Step 4:** `pnpm test` → PASS.
- [ ] **Step 5:** Commit `feat(today): checklist del día con enlaces y tareas rápidas`.

---

### Task 9: Editor de rutina con perfiles y autocompletado `@`

**Files:**
- Create: `src/routine/RoutineView.tsx`, `src/routine/suggestLinks.ts`
- Test: `src/routine/suggestLinks.test.ts`, `src/routine/RoutineView.test.tsx`

**Interfaces:**
- Consumes: `saveTemplate`, `listTemplates`, `createTemplate`, `activateTemplate` (Task 6); `listMedia`, `listCollections` (Task 4).
- Produces:
  ```ts
  export interface LinkSuggestion { label: string; insert: string } // insert: '@pdf:12#last'
  export function suggestLinks(query: string, media: MediaItem[], collections: Collection[]): LinkSuggestion[];
  ```

- [ ] **Step 1: Tests que fallan:**
  - `suggestLinks('@')` → incluye `@libre`, `@seccion:pdfs`, `@seccion:videos`, una por PDF (`@pdf:<id>#last`), video/audio (`@video:<id>` / `@audio:<id>`) y colección (`@playlist:<id>`); máximo 20.
  - `suggestLinks('@gram')` filtra por título sin distinguir mayúsculas ni acentos (`'Gramática'` coincide).
  - `RoutineView`: guardar texto con un enlace desconocido muestra el error con su número de línea y aun así guarda; el selector de perfil cambia la plantilla activa; "Nuevo perfil" pide nombre y lo crea.
- [ ] **Step 2:** `pnpm test src/routine` → FAIL.
- [ ] **Step 3:** Implementar. `<textarea>` simple; al escribir, si la palabra bajo el cursor empieza por `@`, mostrar una lista de `suggestLinks`; Enter/clic reemplaza la palabra por `insert`. Guardado explícito con botón y `Ctrl+S`. `// shortcut: los mazos de Anki no se sugieren hasta la fase 3`.
- [ ] **Step 4:** `pnpm test src/routine` → PASS.
- [ ] **Step 5:** Commit `feat(routine): editor con perfiles y autocompletado de enlaces`.

---

### Task 10: Vista Biblioteca (selector nativo, carpetas recordadas, filtros)

**Files:**
- Create: `src/library/LibraryView.tsx`, `src/library/libraryActions.ts`
- Test: `src/library/libraryActions.test.ts`

**Interfaces:**
- Consumes: Task 3 (`scanFolder`, `pathsExist`, `allowAssetPath`), Task 4 (repo).
- Produces:
  ```ts
  export function addFolder(db: Db, folder: string): Promise<void>;   // allowAssetPath(dir) → scanFolder → importScan → rebuildFolderCollections → guardar en watched_folders
  export function addFiles(db: Db, paths: string[]): Promise<void>;   // allowAssetPath(file) por cada uno, importScan
  export function rescanAll(db: Db): Promise<void>;                   // re-escanea watched_folders + refreshMissing
  export function forgetFolder(db: Db, folder: string): Promise<void>; // removeFolder + quitar de watched_folders
  export function restoreAssetScope(db: Db): Promise<void>;           // al arrancar: allowAssetPath de cada carpeta recordada y de cada archivo suelto
  ```
- Clave `app_settings`: `watched_folders` → `string[]`.

- [ ] **Step 1: Tests que fallan** (mockear `tauriCommands` con `vi.mock`):
  - `addFolder recuerda la carpeta una sola vez`: llamarla dos veces → `watched_folders` tiene 1 elemento y `scanFolder` fue llamado 2 veces.
  - `forgetFolder no toca disco`: tras `forgetFolder`, no se llamó a ningún comando además de los de lectura, y los ítems de esa carpeta ya no están en `listMedia`.
  - `rescanAll marca faltantes`: `pathsExist` devuelve `[false]` → el ítem queda `is_missing = 1`.
- [ ] **Step 2:** `pnpm test src/library` → FAIL.
- [ ] **Step 3:** Implementar acciones y `LibraryView`: botones "Agregar carpeta" (`open({ directory: true })`) y "Agregar archivos" (`open({ multiple: true, filters: [{ name: 'Medios', extensions: ['pdf','mp4','mkv','webm','mp3','m4a','wav'] }] })`), "Re-escanear", lista de carpetas recordadas con "Quitar", filtros Todos / Listas por carpeta / PDFs / Videos-Audios (YouTube queda deshabilitado hasta la fase 4), buscador. Los ítems faltantes muestran "Relocalizar" (`open()` de un archivo → `allowAssetPath` + `relocate`). Clic en un ítem → `useNav.go(...)`. Llamar `restoreAssetScope` en `main.tsx` tras `setDb`.
- [ ] **Step 4:** `pnpm test` → PASS. Prueba manual en `pnpm tauri dev`: agregar una carpeta real con PDFs y audios; ver la lista por carpeta en orden natural; mover un PDF fuera de la carpeta, re-escanear y verlo como faltante; relocalizarlo.
- [ ] **Step 5:** Commit `feat(library): vista con selector nativo, carpetas recordadas y relocalización`.

---

### Task 11: Lector PDF con última página

**Files:**
- Create: `src/pdf/usePdfDocument.ts`, `src/pdf/PdfReader.tsx`
- Test: `src/pdf/usePdfDocument.test.ts`

**Interfaces:**
- Consumes: `getMedia`, `setProgress` (Task 4); `View` `{name:'pdf'}` (Task 8).
- Produces:
  ```ts
  export function usePdfDocument(url: string | null): { doc: PDFDocumentProxy | null; error: string | null };
  export function PdfReader(props: { mediaId: number; page: 'last' | number }): JSX.Element;
  ```

- [ ] **Step 1: Tests que fallan** (mockear `pdfjs-dist` con `vi.mock`):
  - `carga una vez por url`: re-render con la misma url → `getDocument` llamado 1 vez.
  - `destruye al cambiar de libro`: cambiar url → `destroy()` del documento anterior llamado 1 vez.
  - `error legible`: `getDocument` rechaza → `error` no es null y `doc` es null.
- [ ] **Step 2:** `pnpm test src/pdf` → FAIL.
- [ ] **Step 3:** Implementar. Worker: `GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()`. URL del archivo con `convertFileSrc(item.path)`. En `PdfReader`: un `<canvas>`, guardar el `renderTask` en un `ref` y llamar `renderTask.cancel()` antes de cada render nuevo (ignorar `RenderingCancelledException`); controles Anterior / Siguiente / número de página / zoom (50–300 %, pasos de 10 %); `setProgress(id, page, numPages)` con debounce de 500 ms al cambiar de página; estado `done` al llegar a la última página. Si el ítem está `is_missing`, mostrar "Archivo no encontrado" con botón Relocalizar en lugar del canvas.
- [ ] **Step 4:** `pnpm test src/pdf` → PASS. Manual: abrir un PDF desde una tarea `@pdf:<id>#last`, ir a la página 7, cerrar la app, reabrir → vuelve a la 7; cambiar rápido de página/zoom no deja páginas mezcladas.
- [ ] **Step 5:** Commit `feat(pdf): lector con caché de documento, cancelación de render y última página`.

---

### Task 12: Reproductor local con cola por carpeta

**Files:**
- Create: `src/player/playerStore.ts`, `src/player/PlayerView.tsx`, `src/player/MediaClock.tsx`
- Test: `src/player/playerStore.test.ts`

**Interfaces:**
- Consumes: `getMedia`, `collectionItems`, `listCollections`, `setProgress` (Task 4); `View` `{name:'player'}` (Task 8).
- Produces:
  ```ts
  interface PlayerState { queue: MediaItem[]; index: number; autoAdvance: boolean; activeMediaTimeSec: number;
    load(queue: MediaItem[], startIndex: number): void; next(): void; prev(): void; setAutoAdvance(v: boolean): void; setTime(sec: number): void }
  export const usePlayer: UseBoundStore<StoreApi<PlayerState>>;
  export function MediaClock(): JSX.Element; // único componente suscrito a activeMediaTimeSec
  ```

- [ ] **Step 1: Tests que fallan:**
  - `next/prev respetan bordes`: cola de 3, `next()` ×3 deja `index = 2`; `prev()` en 0 deja 0.
  - `load de una colección arranca en el primero no terminado`: ítems con status `done, in_progress, new` → `index = 1`. (La lógica vive en un helper `firstUnfinished(items): number` exportado desde `playerStore.ts`.)
- [ ] **Step 2:** `pnpm test src/player` → FAIL.
- [ ] **Step 3:** Implementar `PlayerView`: `<video>` para `video_local`, `<audio>` para `audio_local`, `src = convertFileSrc(path)`; al montar, `currentTime = last_position`; en `pause` y cada 15 s, `setProgress(id, currentTime, duration)`; en `ended`, marcar `done` y `next()` si `autoAdvance`. Selector de lista por carpeta (`listCollections`), botones Anterior/Siguiente, casilla Auto-avanzar (persistida en `app_settings.player_auto_advance`). En `onError`: mostrar "No se pudo reproducir este archivo (formato o códec no soportado por el sistema)" con la ruta; **no** intentar ningún respaldo. La vista se suscribe a `usePlayer(s => s.queue[s.index])`, no a `activeMediaTimeSec`.
- [ ] **Step 4:** `pnpm test` → PASS. Manual: reproducir un MP3 y un MP4 de una carpeta; pausar, cerrar, reabrir → retoma; con Auto-avanzar pasa a `ep2` tras `ep1`. Probar un MKV: si falla, revisar que estén instalados `gst-plugins-good`, `gst-plugins-bad` y `gst-libav` (WebKitGTK reproduce video con GStreamer) y anotarlo en el README.
- [ ] **Step 5:** Commit `feat(player): reproductor local con cola por carpeta y progreso`.

---

### Task 13: Cierre de fase — build y verificación completa

**Files:**
- Create: `inglesguide/README.md`

- [ ] **Step 1:** `pnpm test` → todos PASS. `cd src-tauri && cargo test && cargo clippy -- -D warnings` → sin errores. `pnpm tsc --noEmit` → sin errores.
- [ ] **Step 2:** `pnpm tauri build` genera el binario/AppImage sin errores.
- [ ] **Step 3:** Recorrido manual de punta a punta con el binario: crear "Rutina Principal" con una tarea `@pdf`, una `@playlist` y una `@libre`; abrir cada una desde Hoy; completar dos; crear "Semana corta" y activarla → las completadas siguen; cerrar y reabrir → el estado persiste. Verificar con `sha256sum` antes/después que un PDF y un MP3 usados **no cambiaron**.
- [ ] **Step 4:** README con: requisitos de sistema (WebKitGTK 4.1, plugins GStreamer), `pnpm install`, `pnpm tauri dev`, `pnpm test`, formato de rutina (copiar el bloque de Task 5) y qué queda para las fases 2–5.
- [ ] **Step 5:** Commit `docs: README y cierre de la fase 1`.
