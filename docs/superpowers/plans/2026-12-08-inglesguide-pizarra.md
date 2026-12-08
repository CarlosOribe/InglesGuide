# Diseño «Pizarra de aula» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quinto diseño elegible: «Pizarra de aula», que cambia toda la app, con su pantalla Hoy escrita como en una pizarra.

**Architecture:** Mismo patrón que El fichero (commit 1de73b3): `"pizarra"` en `Design`, `src/styles/pizarra.css` bajo `:root[data-design="pizarra"]`, componente `src/today/ChalkBoard.tsx` con las mismas props que `FileCards`.

**Tech Stack:** React + TypeScript, zustand, Vitest + Testing Library, Tauri.

**Spec:** `docs/superpowers/specs/2026-12-08-inglesguide-fichero-pizarra-design.md` (sección «Diseño 5»). Boceto: `inglesguide/.impeccable/mocks/decision/pizarra.html`.

## Global Constraints

- Paleta: pizarra `#2a4236` → `#3c5a4a` (degradado radial), marco de madera `#b88c5c` (sombra `#6e5236`, `#5c4229`), tiza `#eef0e6`, tiza atenuada `#c9d6cc`, amarillo tiza `#f4d35e` solo para la tarea actual (su marco y su botón).
- Letras: Kalam (400, 700) solo en títulos, fecha y números grandes; Atkinson Hyperlegible Next (ya guardada) en tareas, notas y botones. Kalam guardada en `src/assets/fonts/` (fontsource, latin + latin-ext).
- Inglés solo en lo escrito con tiza: la fecha del día (`lang="en"`) y los títulos de sección de Hoy («This week», «Time today»). Todo lo demás en español.
- Colores por actividad del usuario en el número de cada tarea (aclarados para leerse sobre verde: `color-mix(in srgb, var(--tone) 55%, white)`).
- Una sola paleta; `.theme-toggle` oculto. Respeta Animaciones reducidas.
- Selector: `{ id: "pizarra", label: "Pizarra de aula", hint: "El día escrito con tiza; la fecha y los títulos, en inglés." }`.

## Review Focus

- Contraste del texto de tiza atenuada sobre verde (≥ 4.5:1 para texto normal) → verificación en Task 3.
- Fecha en inglés para todos los días del mes (1st, 2nd, 3rd, 11th–13th, 21st, 22nd, 23rd, 31st) → test en Task 1.
- Otro día elegido: la fecha en inglés cambia y la tarea se marca igual → test en Task 2.
- Título largo en la tarea abierta: no desborda → `overflow-wrap:anywhere`, captura en Task 3.
- Ventana angosta (~500 px): el marco de madera no se come el contenido → captura en Task 3.

---

### Task 1: Selector, letra, piel base y fecha en inglés

**Files:** Create `src/styles/pizarra.css`, fuentes Kalam, `.impeccable/surfaces/src-today-chalkboard-tsx.md`. Modify `src/settings/appearance.ts`, `src/App.tsx`, `src/settings/SettingsView.tsx` + `settings.css` (miniatura), `src/ui/format.ts`, `.impeccable/config.json` (regla de fuente «kalam»). Test: `src/settings/appearance.test.ts`, `src/ui/format.test.ts`.

**Produces:** `Design` con `"pizarra"`; `chalkDate(date: string): string` en `src/ui/format.ts`.

- [ ] Test `chalkDate`: `"2026-12-07"` → `"Monday, 7th December"`; `"2026-12-01"` → `"Tuesday, 1st December"`; `"2026-12-02"` → `…2nd…`; `"2026-12-03"` → `…3rd…`; `"2026-12-11"`/`12`/`13` → `11th`/`12th`/`13th`; `"2026-12-21"`/`22`/`23` → `21st`/`22nd`/`23rd`; `"2026-12-31"` → `"Thursday, 31st December"`.
- [ ] Test appearance: `setDesign(db, "pizarra")` se aplica y se recarga.
- [ ] Ambos FAIL → implementar → PASS; `pnpm test`, `pnpm tsc --noEmit`.
- [ ] Commit `feat(diseños): selector y piel base de la Pizarra`

### Task 2: Hoy escrito en la pizarra

**Files:** Create `src/today/ChalkBoard.tsx`, `src/today/ChalkBoard.test.ts`. Modify `src/today/TodayView.tsx` (rama `"pizarra"`; con pizarra, `h1` = `chalkDate(shownDate)` con `lang="en"`, y los títulos «This week» / «Time today» con `lang="en"`), `src/styles/pizarra.css`. Test: `src/today/TodayView.test.tsx`.

**Produces:** `chalkOrder<T extends { time: string | null }>(items: T[]): T[]` (por hora, sin hora al final, estable) y `ChalkBoard(props)` con las props de `FileCards`.

- [ ] Test `chalkOrder`: `[18:00, null, 08:00, 10:00]` → `[08:00, 10:00, 18:00, null]`; vacío → vacío.
- [ ] Test TodayView con `design: "pizarra"`: `heading level 1` = «Monday, 7th December»; lista `{ name: "Tareas de hoy" }` con «Libro» abierta (`heading "Libro"` dentro) y «Diez»; click en `button /Diez/` → `heading "Diez"`; marcar `checkbox /Diez/` guarda `completed = 1`; botón «Mar» → `heading level 1` = «Tuesday, 8th December».
- [ ] FAIL → implementar. Lista `<ol aria-label={label}>` numerada (`1.`, `2.`…), cada tarea: número con color de su actividad, casilla, botón con título, hora a la derecha; hechas tachadas. La elegida se abre en su lugar enmarcada en amarillo tiza: título, tipo/hora/recurso, avance grande en Kalam, nota, botón amarillo (`info?.verb ?? "Empezar"` / «Volver al recurso»), «Hecha», minutos de hoy. → PASS; `pnpm test`.
- [ ] Commit `feat(diseños): Hoy escrito en la Pizarra`

### Task 3: Resto de la app y verificación visual

**Files:** Modify `src/styles/pizarra.css`.

- [ ] Rutina (cada día un trozo de pizarra, tareas con raya de color), Biblioteca (tarjetas verde pizarra con banda de color), cola del reproductor, lector y reproductor sin huecos; editor de notas y textos largos en papel claro para leer cómodo (la tiza es para títulos).
- [ ] Capturas con `pnpm dev` + `?design=pizarra` (chromium headless) de todas las pantallas a 1440 y 500 px; revisar contraste y desbordes. Volver a Clásico: nada queda.
- [ ] `pnpm test`, `pnpm build` → PASS. Commit `feat(diseños): la Pizarra en toda la app`.
