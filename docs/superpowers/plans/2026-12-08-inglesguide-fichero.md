# Diseño «El fichero» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cuarto diseño elegible en Configuración → Diseño: «El fichero», que cambia toda la app y tiene su propia pantalla Hoy hecha de fichas.

**Architecture:** Igual que «Curso en casete» (commit fbd1daa): valor `"fichero"` en `Design`, `data-design="fichero"` en la raíz, un CSS `src/styles/fichero.css` donde todo cuelga de `:root[data-design="fichero"]`, y un componente `src/today/FileCards.tsx` que TodayView usa con las mismas props que `CassetteLabel`.

**Tech Stack:** React + TypeScript, zustand, Vitest + Testing Library, Tauri.

**Spec:** `docs/superpowers/specs/2026-12-08-inglesguide-fichero-pizarra-design.md` (sección «Diseño 4»). Boceto: `inglesguide/.impeccable/mocks/decision/assigned.html` (ignorado por git, local).

## Global Constraints

- Paleta: riel verde esmaltado `#3d4a40`, ficha `#fcfcfa`, renglón azul `#d9e5f1`, fondo `#e9ece6`, tinta `#1f2a22`, tinta atenuada `#5b675e`. Rojo `#d63a2c` solo en la ficha en curso (línea superior de 5px) y su botón principal; en ningún otro lugar.
- Pestañas de cartulina con los colores por actividad del usuario (`var(--c-<tone>)`), nunca colores fijos.
- Letra: Atkinson Hyperlegible Next (400, 500, 700, 800), woff2 guardadas en `src/assets/fonts/` (bajar de `@fontsource/atkinson-hyperlegible-next` vía cdn.jsdelivr.net, subsets latin y latin-ext, con los mismos `unicode-range` que usa `casete.css`). Sin carga desde internet.
- Una sola paleta: ocultar `.theme-toggle` como hace casete; opciones de estante solo con Clásico (ya resuelto en SettingsView).
- Respetar Animaciones reducidas (`[data-motion="reduced"]`) y el papel del PDF.
- Textos de la interfaz en español.
- Etiqueta del selector: `{ id: "fichero", label: "El fichero", hint: "Cada tarea, una ficha con la pestaña de su actividad." }`.

## Review Focus

- Día sin tareas / un solo día con todas hechas: la ficha «Ahora» no debe quedar vacía ni romper; si no hay seleccionada, la lista se ve sola → test en Task 2.
- Título de tarea muy largo: la ficha no se desborda horizontalmente (CSS `overflow-wrap:anywhere`) → verificación visual en Task 3.
- Ventana angosta (~500 px): las pestañas no se superponen al título y el riel no tapa el contenido → verificación visual en Task 3.
- Cambiar de diseño en caliente (Fichero → Clásico): no queda ningún estilo del fichero (todo bajo `:root[data-design="fichero"]`) → revisión del CSS en Task 3.
- Tarea de otro día (selector de día en Hoy): se elige, empieza y marca igual que en Clásico → test en Task 2.

---

### Task 1: Selector, letra y piel base

**Files:**
- Create: `.impeccable/surfaces/src-today-filecards-tsx.md` (contrato de dirección, mismo formato que `src-today-cassettelabel-tsx.md`; THESIS/OWN-WORLD/STORY/FIRST VIEWPORT/FORM tomados del spec y de `payload.json` opción `assigned`)
- Create: `src/styles/fichero.css`, `src/assets/fonts/atkinson-hyperlegible-next-{400,500,700,800}-latin{,-ext}.woff2`
- Modify: `src/settings/appearance.ts:10-15`, `src/App.tsx:3` (import del CSS), `src/settings/SettingsView.tsx` (`DesignThumb`), `src/settings/settings.css` (miniatura `.design-thumb.is-fichero`), `.impeccable/config.json` (regla `design-system-font` para «atkinson hyperlegible next», como las de Barlow)
- Test: `src/settings/appearance.test.ts`

**Interfaces:**
- Produces: `Design = "clasico" | "salidas" | "casete" | "fichero"`; tokens CSS de la piel (`--ink`, `--paper`, `--line`, etc. como en casete) más `--rail: #3d4a40`, `--card: #fcfcfa`, `--rule: #d9e5f1`, `--now: #d63a2c`.

- [ ] **Step 1: Test** — en `appearance.test.ts`, `test("el diseño fichero se guarda y se aplica a la raíz")`: `await setDesign(db, "fichero")` → `document.documentElement.dataset.design === "fichero"`; tras `useAppearance.setState({design:"clasico"})` y `loadAppearance(db)`, `design === "fichero"`.
- [ ] **Step 2:** `cd inglesguide && pnpm vitest run src/settings/appearance.test.ts` → FAIL (vuelve a "clasico").
- [ ] **Step 3:** Agregar `"fichero"` al tipo y a `DESIGNS` con la etiqueta de Global Constraints. Bajar las fuentes, `@font-face` en `fichero.css`, tokens y piel base: `body` fondo `#e9ece6`; `.topbar` como riel verde lateral a la izquierda (`.app` en grid de dos columnas, `.mainnav` en columna, el actual en blanco con tinta `#1f2a22`, cronómetro abajo en `#2f3a32`); `.view` sobre fondo; `.btn.primary` verde riel salvo `.now-go` (Task 2). Miniatura: riel verde a la izquierda y dos fichas blancas con pestañas de color.
- [ ] **Step 4:** Test anterior → PASS; `pnpm test` completo → PASS; `pnpm tsc --noEmit` → sin errores.
- [ ] **Step 5: Commit** `feat(diseños): selector y piel base de El fichero`

### Task 2: Hoy como fichas

**Files:**
- Create: `src/today/FileCards.tsx`, `src/today/FileCards.test.ts`
- Modify: `src/today/TodayView.tsx:179` (rama `design === "fichero"` antes de `"casete"`, mismas props que `CassetteLabel`), `src/styles/fichero.css`
- Test: `src/today/TodayView.test.tsx`

**Interfaces:**
- Consumes: `DailyEntry`, `Tone`, `TONES`, `CoverInfo`, `coverInfo` como en `CassetteLabel.tsx`; reutilizar su hook de avance moviendo `useRatios` a exportado desde `CassetteLabel.tsx` (no copiarlo).
- Produces: `fileOrder<T extends { id: number; time: string | null; completed: number }>(items: T[], selectedId: number | null): { now: T | null; rest: T[] }` y `FileCards(props)` con la misma firma de props que `CassetteLabel`.

- [ ] **Step 1: Test** `FileCards.test.ts`, `test("la elegida va como ficha Ahora; el resto por hora, sin hora al final y las hechas al fondo")`:
  ```ts
  const items = [
    { id: 1, time: "18:00", completed: 0 }, { id: 2, time: null, completed: 0 },
    { id: 3, time: "08:00", completed: 1 }, { id: 4, time: "09:30", completed: 0 }, { id: 5, time: "10:00", completed: 0 },
  ];
  const { now, rest } = fileOrder(items, 5);
  expect(now?.id).toBe(5);
  expect(rest.map((x) => x.id)).toEqual([4, 1, 2, 3]);
  expect(fileOrder(items, null).now).toBeNull();
  expect(fileOrder([], 7)).toEqual({ now: null, rest: [] });
  ```
- [ ] **Step 2: Test** en `TodayView.test.tsx`, `test("con el diseño El fichero, Hoy son fichas y la elegida es la ficha Ahora")`, mismo esqueleto try/finally que el de casete: la región `{ name: /Ahora/ }` contiene `heading "Libro"`; la lista `{ name: "Tareas de hoy" }` contiene «Diez»; click en `button { name: /Diez/ }` → la región Ahora pasa a tener `heading "Diez"`; marcar `checkbox { name: /Diez/ }` guarda `completed = 1` (como el test del tablero).
- [ ] **Step 3:** Ambos → FAIL.
- [ ] **Step 4:** Implementar `fileOrder` y `FileCards`. Estructura: `<section aria-label="{label}: Ahora">` con la ficha en curso (`article`, `h3` título, tipo + hora + recurso, avance grande `p.value / p.of`, barra, nota/aviso, botón `.now-go` con `info?.verb ?? "Empezar"` o «Volver al recurso», casilla «Hecha», minutos de hoy — mismos datos que `OpenTrack`). Debajo `<ol aria-label="Tareas de hoy">`: cada ficha con pestaña (`.file-tab`, texto `TONES[tone].label`, fondo `var(--c-<tone>)`), hora, casilla, botón con título y tipo, barra de avance. Sin elegida: no se renderiza la sección Ahora. CSS: ficha Ahora con renglones `repeating-linear-gradient(var(--card) 0 39px, var(--rule) 39px 40px)` y `border-top: 5px solid var(--now)`; pestañas escalonadas a la izquierda; hechas con opacidad .55.
- [ ] **Step 5:** Tests → PASS; `pnpm test` → PASS.
- [ ] **Step 6: Commit** `feat(diseños): Hoy como fichas en El fichero`

### Task 3: Resto de la app y verificación visual

**Files:**
- Modify: `src/styles/fichero.css`

- [ ] **Step 1:** Estilos para Rutina (cada día una ficha con pestaña de su día), Biblioteca y cola del reproductor (`.queue`, `.ep` como fichas en fila con pestaña de actividad), Cuaderno, Progreso y Configuración (paneles blancos sobre `#e9ece6`, sombra `0 1px 0 #c7cdc4, 0 6px 14px -10px #3d4a4055`). Recorrer los selectores que estiliza `casete.css` como lista de qué cubrir. `overflow-wrap:anywhere` en títulos de ficha.
- [ ] **Step 2:** Abrir la app (`pnpm tauri dev` o el preview de `src/dev/startPreview`) con El fichero y revisar cada pantalla a ancho completo y a ~500 px: nada desbordado, pestañas sin tapar texto, rojo solo en la ficha Ahora. Volver a Clásico y confirmar que no queda nada del fichero.
- [ ] **Step 3:** `pnpm test` y `pnpm build` → PASS.
- [ ] **Step 4: Commit** `feat(diseños): El fichero en toda la app`
