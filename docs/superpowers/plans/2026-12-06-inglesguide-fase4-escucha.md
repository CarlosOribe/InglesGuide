# InglesGuide Fase 4 (Escucha) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Practise listening in the player with an A–B loop, speed control, shortcuts and clickable subtitles, and bring in YouTube, either downloaded or as a link.

**Architecture:**
- Pure functions handle the loop, speed, shortcuts and subtitles.
- A `MediaEngine` interface hides the difference between `<audio>`/`<video>` and the YouTube IFrame player, so one `PlayerBar` drives all three.
- Rust finds subtitle files and runs `yt-dlp` on a thread, emitting events.
- Links are `media_items` rows with `kind='youtube'`.

**Tech Stack:** Tauri 2 (Rust `std::process`, `tauri::Emitter`, PathResolver), React 19, TypeScript, Zustand, Vitest + Testing Library, SQLite through `Db`.

**Spec:** `docs/superpowers/specs/2026-12-06-inglesguide-fase4-escucha-design.md`. Read the sections "Decisiones tomadas tras la revisión", "Elegir entre descargar o guardar el enlace" and "Resultado de la prueba".

## Global Constraints
- **Speed steps:** exactly `[0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5]`.
  - `preservesPitch = true`.
  - Remembered under the settings key `speed:<mediaId>`.
  - In YouTube mode, steps not in `getAvailablePlaybackRates()` are skipped.
- **Loop:**
  - B < A means swap. |B − A| < 0.5 s is ignored.
  - Cleared when the track changes; never saved.
  - Seeking outside the range doesn't clear it.
- **Seek:** ← and → move 5 s.
- **Shortcuts:**
  - Space: play/pause. ←/→: ∓5 s. `a`/`b`: loop marks. Esc: clear the loop. `r`: repeat the current line. `,`/`.`: speed down/up. `s`: show/hide subtitles.
  - None of them fire while typing in an input, textarea, select or contenteditable, or when Ctrl, Alt or Meta is held.
- **Subtitles:**
  - Lookup order next to the file: `.en.vtt`, `.en.srt`, `.vtt`, `.srt`, then any `.<lang>.vtt|srt` whose lang starts with `en`.
  - Visibility is the setting `subs_visible` (default `true`).
- **"A notas"** inserts `[MM:SS] <texto de la frase>` at the note's caret, using the same `[MM:SS]` format as `formatStamp`.
- **Downloads:**
  - Root folder: `<video_dir>/InglesGuide/`. Single videos go to `Videos sueltos/`; a list goes to `<título de la lista>/` with files named `NNN - título.mp4`.
  - Command line: `-f "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]" --merge-output-format mp4 --write-subs --write-auto-subs --sub-langs en,en-orig --sub-format vtt`, with `--ignore-errors` for lists.
  - One download at a time.
  - On cancel or error, delete `*.part`, `*.ytdl` and `*.f<digits>.*` **only inside the target folder**.
- **Link mode:**
  - `kind='youtube'`, with `path` the canonical `https://www.youtube.com/watch?v=<id>`.
  - Subtitles are fetched with `--skip-download` into `<app_cache_dir>/subs/<id>.en.vtt`.
  - Playback uses the IFrame API (`host https://www.youtube.com`, `playerVars {playsinline:1, rel:0, origin: location.origin}`), polling every 200 ms.
- **Copy (Spanish, exact):**
  - Dialog buttons: `Descargar` / `Guardar enlace`.
  - `Ya hay una descarga en curso`
  - `No encuentro yt-dlp. Instálalo con: sudo pacman -S yt-dlp yt-dlp-ejs`
  - `YouTube cambió y yt-dlp quedó viejo. Actualiza con: sudo pacman -Syu yt-dlp yt-dlp-ejs`
  - `Repetir`, `A notas`, `Transcripción`, `Ocultar subtítulos` / `Mostrar subtítulos`, `Atajos`, `Agregar de YouTube`
- **User files:** the app never modifies them. It writes only to its download root and its cache.
- **Scanner:** keeps ignoring `.vtt`, `.srt`, `.part` and `.ytdl`. `kind_for` already does, and a test pins it.

## Review Focus
1. **A YouTube auto-caption VTT with rolling duplicated lines and `<00:00:01.200><c>` tags** should become clean, non-repeated lines. Task 3, test `subtítulos automáticos de YouTube sin repeticiones`.
2. **A shortcut pressed while typing in the notes panel** should do nothing. Task 1, test `no actúa mientras se escribe`. Task 2, test `Espacio en las notas no pausa`.
3. **A cancelled download** leaves no files that a rescan would pick up as videos. Task 5, test `limpia restos solo en la carpeta destino`.
4. **Converting a link to a download** keeps the same id, progress and notes. Task 6, test `descargar un enlace conserva id y avance`.
5. **The loop survives seeking outside it,** and dragging the scrubber or pressing ← does not clear it. Task 1, test `fuera del tramo no salta hasta pasar B`.

---

## Parte 1 · Bucle, velocidad y atajos

### Task 1: Pure player logic
**Files:**
- Create `inglesguide/src/player/loop.ts`, `speed.ts` and `shortcuts.ts`, each with its `.test.ts`.

**Produces:**
- `type Loop = { a: number | null; b: number | null }`
- `mark(loop: Loop, which: "a" | "b", t: number): Loop`. When both marks are set: swap if B < A, and drop B if |B − A| < 0.5.
- `loopTarget(loop: Loop, t: number): number | null`. Returns `a` when the loop is complete and `t >= b`, otherwise `null`.
- `SPEEDS`
- `stepSpeed(current: number, dir: -1 | 1, available?: number[]): number`. Moves to the neighbouring step among `SPEEDS ∩ available` and clamps at the ends.
- `type PlayerAction = "toggle" | "back" | "fwd" | "markA" | "markB" | "clearLoop" | "repeatLine" | "slower" | "faster" | "toggleSubs"`
- `playerAction(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "target">): PlayerAction | null`

- [ ] **Tests:**
  - `mark` with A=10 then B=4 gives `{a:4,b:10}`.
  - `mark` with A=10 then B=10.3 gives `{a:10,b:null}`.
  - **fuera del tramo no salta hasta pasar B:** with loop `{a:4,b:10}`: `loopTarget(…, 2)` is `null`, `(…, 9.9)` is `null`, `(…, 10)` is `4`.
  - `stepSpeed(1, 1)` is `1.1`. `stepSpeed(1.5, 1)` is `1.5`. `stepSpeed(1, -1, [0.25,0.5,0.75,1,1.25,1.5,2])` is `0.75`.
  - `playerAction` maps `" "` to `toggle`, `"ArrowLeft"` to `back`, `"a"` and `"A"` to `markA`, `"Escape"` to `clearLoop`, `","` to `slower`.
  - **no actúa mientras se escribe:** target `<textarea>` or `<input>` gives `null`. `ctrlKey` gives `null`.
- [ ] Watch the tests fail, implement, watch them pass. Commit `feat(reproductor): lógica de bucle, velocidad y atajos`.

### Task 2: Engine and controls bar
**Files:**
- Create `inglesguide/src/player/engine.ts` and `inglesguide/src/player/PlayerBar.tsx`.
- Modify `inglesguide/src/player/PlayerView.tsx`, `player.css` and `PlayerView.test.tsx`.

**Produces:**
- `interface MediaEngine { time(): number; duration(): number; paused(): boolean; play(): void; pause(): void; seek(t: number): void; setRate(r: number): void; rates(): number[] | undefined }`
- `htmlEngine(el: HTMLMediaElement): MediaEngine`. `setRate` also sets `preservesPitch = true`; `rates()` returns `undefined`, meaning all steps are available.
- `PlayerBar({ engine, duration, playing, loop, rate, isVideo, onLoop, onRate, onToggleFullscreen?, extra? })`. `extra` holds the subtitles button from Task 4.
- PlayerView owns `loop` and `rate` state, plus `engineRef: MutableRefObject<MediaEngine | null>`. Task 4 consumes these.

- [ ] **Tests** in `PlayerView.test.tsx`, using a `video_local` fixture and a stubbed `HTMLMediaElement.prototype.play`/`pause`:
  - The `<video>` has no `controls` attribute.
  - The `−5 s` button sets `currentTime` from 20 to 15.
  - Pressing `.` sets `playbackRate` to `1.1`. After unmount and remount, the speed is still 1.1, because `speed:<id>` was saved.
  - Keys `a` at t=4, then `b` at t=10, then a `timeupdate` at 10.2 sets `currentTime` to 4. The loop band element `.loop-band` is present.
  - **Espacio en las notas no pausa:** with the notes panel open, a keydown `" "` whose target is the note textarea doesn't call `pause`/`play`.
  - Changing the track clears the loop.
- [ ] **Implement:**
  - One `window` keydown listener in PlayerView maps `playerAction` to engine calls and calls `preventDefault` when an action matches.
  - Apply the loop in `onTimeUpdate` for HTML media; Task 6 adds a 200 ms poll for YouTube.
  - `Scrubber` moves into PlayerBar, with step `0.1`, and draws `.loop-band` from `left:a/d`, `width:(b-a)/d`.
  - The speed `<select>` lists the steps.
  - Fullscreen calls `requestFullscreen` on the video wrapper. Clicking the video toggles play.
  - `"Atajos"` is a `<details>` listing the shortcuts table.
- [ ] Run the full suite. Commit `feat(reproductor): bucle A–B, velocidad, −5 s y atajos`. Merge into `main` as **Parte 1**.

## Parte 2 · Subtítulos

### Task 3: Read subtitles
**Files:**
- Create `inglesguide/src/player/subtitles.ts` (+test), `inglesguide/src-tauri/src/subs.rs` and `inglesguide/src/test/fixtures/yt-auto.vtt`, a real auto-caption snippet with rolling lines and `<c>` tags.
- Modify `lib.rs` and `tauriCommands.ts`.

**Produces:**
- `type Cue = { start: number; end: number; text: string }`
- `parseSubtitles(text: string): Cue[]`
- `cueAt(cues: Cue[], t: number): number`. Binary search; returns −1 when no cue is active.
- Rust `find_subtitles(media_path: String) -> Option<String>`. Returns the file text:
  - For an `http` path, it reads `<app_cache_dir>/subs/<id>.en.vtt`.
  - Otherwise it uses the lookup order from Global Constraints.
- TS wrapper `findSubtitles(path: string): Promise<string | null>`.
- Rust `fn pick_subtitle(dir_entries: &[String], stem: &str) -> Option<String>` (pure, tested).

- [ ] **TS tests:**
  - A VTT with a header, `NOTE` blocks and cue settings (`align:start position:0%`) gives the right start, end and text.
  - An SRT with `00:00:01,200 --> 00:00:03,360` and a multi-line cue gives text joined with a space.
  - **subtítulos automáticos de YouTube sin repeticiones:** from the fixture, no cue text repeats the previous cue's text; there are no `<` characters; zero-length cues are dropped.
  - `cueAt` returns the index at `start`, −1 in the gaps, and works on 2000 cues.
- [ ] **Rust tests** for `pick_subtitle`, with stem `ep`:
  - `["ep.srt","ep.en.vtt"]` gives `ep.en.vtt`.
  - `["ep.en-US.srt"]` gives `ep.en-US.srt`.
  - `["ep.es.vtt"]` gives `None`.
  - `["otro.en.vtt"]` gives `None`.
  - Also test that `scan::kind_for` returns `None` for `x.vtt`, `x.srt`, `x.mp4.part` and `x.ytdl`.
- [ ] **Implement.** For the auto-caption dedup: strip tags; for each cue keep only the lines that aren't the previous cue's last line; drop cues that end up empty or shorter than 0.05 s.
- [ ] Commit `feat(subtítulos): leer VTT y SRT junto al archivo`.

### Task 4: Subtitles in the player
**Files:**
- Create `inglesguide/src/player/Transcript.tsx`.
- Modify `PlayerView.tsx`, `player.css`, `notes/NotesPanel.tsx` and their tests.

**Consumes:**
- From Task 2: `engineRef`, `loop`, `setLoop`.
- From Task 3: `findSubtitles`, `parseSubtitles`, `cueAt`.

**Produces:** `NotesPanel` and `NoteEditor` take the prop `insertRequest?: { text: string; nonce: number }`. When `nonce` changes and the note is loaded, the editor inserts `text` at the caret (or at the end if the editor never had focus) and saves.

- [ ] **Tests:**
  - With `findSubtitles` mocked to a 3-cue VTT, at t=1.5 the line `.sub-line` shows cue 0's text.
  - `Ocultar subtítulos` hides it, and the setting `subs_visible` is `false` after remount.
  - The `s` key toggles the subtitles.
  - Clicking cue 2 in `Transcripción` sets `currentTime` to its start.
  - `Repetir` on cue 1, and the `r` key, set the loop to `[cue1.start, cue1.end]`.
  - `A notas` on cue 1 (start 65 s) opens the notes panel and its textarea ends with `[01:05] <texto>`.
  - Without subtitles (mock returns `null`), there is no `.sub-line` and no "Transcripción".
  - NotesPanel test: `insertRequest` inserts at the caret position.
- [ ] **Implement the layout:**
  - The side column shows when there are subtitles or the notes are open.
  - With both, a tablist `Transcripción | Notas`, with Notas selected when it opens via `A notas`.
  - The transcript auto-scrolls the active cue into view (`scrollIntoView({block:"nearest"})`) unless the user scrolled in the last 3 s.
- [ ] Run the full suite. Commit `feat(subtítulos): frase actual, transcripción, Repetir y A notas`. Merge into `main` as **Parte 2**.

## Parte 3 · YouTube

### Task 5: yt-dlp from Rust
**Files:**
- Create `inglesguide/src-tauri/src/youtube.rs`.
- Modify `lib.rs` and `tauriCommands.ts`.

**Produces** (each a Tauri command plus a TS wrapper):
- `yt_probe(url) -> Probe { title: String, playlist: bool, entries: Vec<Entry { id, title }>, approx_bytes: Option<u64> }`. Uses `yt-dlp -J --flat-playlist`; for a single video, `approx_bytes` is `filesize_approx` of the chosen format.
- `yt_download(url, playlist_title: Option<String>) -> Result<(), String>`:
  - Errors: `"ocupado"` if a download is running, `"yt-dlp-no-instalado"` if the binary is missing.
  - Otherwise it spawns a thread and emits:
    - `yt-progress { title, percent: f32, index: u32, count: u32 }`
    - `yt-done { folder: String, files: Vec<String>, failed: Vec<String> }`, where `files` come from `--print after_move:filepath`
    - `yt-error { message }`. The message is `"yt-dlp-viejo"` when stderr has `Requested format is not available`, otherwise it is the first `ERROR:` line.
- `yt_cancel()` kills the child and cleans up. The final event is `yt-error { message: "cancelado" }`.
- `yt_fetch_subs(video_id) -> bool` writes to the cache.
- `yt_download_root() -> String`.

The pure helpers are tested:
- `parse_progress(line: &str) -> Option<Progress>`. The template is `--newline --progress-template "download:IGP %(progress._percent_str)s|%(info.playlist_index)s|%(info.n_entries)s|%(info.title)s"`.
- `sanitize_folder(name) -> String`. Replaces `/` and `\0`, trims, and falls back to `"Lista de YouTube"`.
- `cleanup_partials(dir: &Path)`.
- `classify_error(stderr) -> String`.

- [ ] **Rust tests:**
  - `parse_progress("IGP  42.5%|3|10|Clase 1")` gives `{percent 42.5, index 3, count 10, title "Clase 1"}`.
  - `"IGP 100%|NA|NA|X"` gives index 1 and count 1.
  - Non-`IGP` lines give `None`.
  - **limpia restos solo en la carpeta destino:** in a tempdir, files `a.mp4.part`, `a.f137.mp4`, `a.ytdl`, `b.mp4` and `b.en.vtt`, plus a sibling dir with `c.part`. After cleanup, only `b.mp4` and `b.en.vtt` remain and the sibling's `c.part` is untouched.
  - `classify_error` maps the "Requested format" text to `yt-dlp-viejo`.
  - `#[ignore] probe_real` runs against `jNQXAC9IVRw`.
- [ ] Commit `feat(youtube): descargar y consultar con yt-dlp`.

### Task 6: YouTube in the app
**Files:**
- Create:
  - `inglesguide/src/youtube/downloadsStore.ts`, `DownloadIndicator.tsx`, `YoutubeAddDialog.tsx` and `youtubeRepo.ts` (+tests)
  - `inglesguide/src/player/youtubeEngine.ts`
  - `inglesguide/src/player/YoutubeFrame.tsx`
- Modify `App.tsx` (indicator in the top bar), `LibraryView.tsx`, `PlayerView.tsx`, `routine/suggestLinks.ts`, `ui/activity.ts` and `README.md`.

**Consumes:** the Task 5 wrappers and the Task 2 `MediaEngine`.

**Produces:**
- `canonicalUrl(id: string): string`
- `videoIdOf(url: string): string | null`. Handles `watch?v=`, `youtu.be/`, `shorts/` and `embed/`.
- `addLinks(db, entries: {id,title}[], listTitle: string | null): Promise<number[]>`. Rows are `kind 'youtube'` with `folder = null`; when `listTitle` is set, it creates a `manual` collection with that name and the items in order.
- `toLocal(db, id, filePath)`. Sets `kind='video_local'`, then calls the existing `relocate(db, id, filePath)`.
- `useDownloads` (zustand): `{ active: {title,percent,index,count} | null; result: {failed:string[]} | null; error: string | null; start(url, listTitle, linkIds?) ; cancel() }`. It subscribes to the events once (`listen`).
- **On `yt-done`:**
  - `addFolder(db, root)` (idempotent);
  - if `linkIds` is set, call `toLocal` for each file whose name contains the title of the matching link;
  - `rebuildFolderCollections`.

- [ ] **Tests:**
  - **`videoIdOf`:** cases for the four URL forms, and `null` for `https://example.com`.
  - **`addLinks`:** two entries plus a list title give 2 rows with `kind='youtube'` and 1 manual collection with positions 0 and 1. Adding the same video twice doesn't duplicate it (path is UNIQUE, `ON CONFLICT DO NOTHING`).
  - **descargar un enlace conserva id y avance:** link id with `setProgress(…, 30)` and a note on `noteKeyFor(id)`. After `toLocal(db, id, "/v/Clase.mp4")`, `getMedia(id)` gives `kind 'video_local'` and `last_position 30`, and the note still exists.
  - **YoutubeAddDialog** (with the wrappers mocked):
    - pasting a URL shows the title and the `Descargar` and `Guardar enlace` buttons;
    - `Guardar enlace` creates the rows and calls `ytFetchSubs` per id;
    - with `active` set, the field is disabled and shows `Ya hay una descarga en curso`;
    - the `yt-dlp-no-instalado` and `yt-dlp-viejo` errors show the exact copy.
  - **DownloadIndicator:** shows `42 %` and `2 de 10`; Cancelar calls `ytCancel`.
  - **PlayerView with a `youtube` item** (`window.YT` stubbed with a fake player exposing `getCurrentTime`, `seekTo`, `setPlaybackRate`, `getAvailablePlaybackRates`):
    - the `−5 s` button calls `seekTo(t-5, true)`;
    - the loop polled at 200 ms (fake timers) seeks back to A;
    - `NotesPanel` stamps use `getCurrentTime`.
- [ ] **Implement:**
  - **Library:**
    - enable the `YouTube` filter tab (kind `youtube`);
    - add an `Agregar de YouTube` button that opens the dialog;
    - a link item shows a `Cloud` icon and a `Descargar` action, which calls `start(canonicalUrl, null, [id])`.
  - **Wiring:**
    - `toneOfMedia("youtube")` is `"video"`;
    - `suggestLinks` maps youtube to `Video · <título>` / `@video:<id>`;
    - remove the `shortcut:` comment.
  - **Player:** for a link item, render `YoutubeFrame`, which loads the IFrame API as in the spike and hands a `youtubeEngine(player)` to PlayerView. Subtitles come from `findSubtitles(path)`.
  - **README:** a "YouTube" section covering the two modes, the download folder and how to update yt-dlp.
- [ ] Run the full suite plus `tsc`, `build` and `cargo test`. Commit `feat(youtube): descargar o guardar enlace, con subtítulos`. Merge into `main` as **Parte 3**.

### Task 7: Closing
- [ ] Do a whole-branch review with a fresh reviewer (`executing-plans` § Final Review), giving it this Review Focus. Fix the Critical and Important findings with TDD.
- [ ] Check `pnpm test`, `pnpm tsc --noEmit`, `pnpm build` and `cargo test`. Report to the user in Spanish, saying what to test by hand: real YouTube download, link playback, subtitles on a real `.srt`.
