---
name: InglesGuide
description: Daily English study as a shelf of graded readers, one spine colour per activity.
colors:
  ink: "#16243b"
  ink-2: "#2b3a55"
  muted: "#56617a"
  faint: "#8c95a8"
  paper: "#ffffff"
  shelf: "#f3f5f8"
  shelf-2: "#e9ecf2"
  line: "#dfe3ea"
  line-strong: "#c5cbd6"
  spine-pdf: "#c33d28"
  spine-pdf-tint: "#fbebe8"
  spine-audio: "#2b62a3"
  spine-audio-tint: "#e9f0f8"
  spine-video: "#6845a9"
  spine-video-tint: "#f0ebf8"
  spine-anki: "#f0b400"
  spine-anki-tint: "#fdf5dc"
  spine-anki-deep: "#8a6800"
  spine-libre: "#2c7a4a"
  spine-libre-tint: "#e8f3ec"
  danger: "#b3261e"
  danger-tint: "#fbeceb"
  danger-line: "#f0c9c6"
  annotation-ink: "#1d4fd8"
  highlight-yellow: "rgb(255 214 0 / 0.42)"
  highlight-green: "rgb(80 200 120 / 0.36)"
  highlight-pink: "rgb(255 105 160 / 0.34)"
  highlight-blue: "rgb(90 160 255 / 0.34)"
  dark-paper: "#0f1726"
  dark-shelf: "#162033"
  dark-shelf-2: "#1e2a41"
  dark-line: "#27344d"
  dark-line-strong: "#3a4a66"
  dark-ink: "#e6ebf3"
  dark-ink-2: "#c9d2e0"
  dark-muted: "#9ca8bc"
  dark-faint: "#6f7c93"
  dark-plank: "#8796b0"
  dark-danger: "#ff8a80"
  dark-danger-tint: "#3a1c22"
  dark-danger-line: "#6b2e35"
typography:
  figure:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  display:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 900
    lineHeight: 1.12
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1
  spine-meta:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 800
    letterSpacing: "0.04em"
  mono:
    fontFamily: "ui-monospace, DejaVu Sans Mono, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  sm: "3px"
  md: "6px"
  pill: "999px"
spacing:
  xs: "0.4rem"
  sm: "0.6rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
  2xl: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0 0.9rem"
    height: "2.25rem"
  button-primary-hover:
    backgroundColor: "{colors.ink-2}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 0.9rem"
    height: "2.25rem"
  button-secondary-hover:
    backgroundColor: "{colors.shelf}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 0.9rem"
    height: "2.25rem"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.55rem 0.7rem"
    height: "2.25rem"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 0.8rem"
  tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  spine:
    backgroundColor: "{colors.spine-pdf}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    width: "5.5rem"
  cover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "1.4rem 1.5rem 1.5rem"
    width: "23rem"
  mini-cover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 1rem 1rem"
  book:
    backgroundColor: "{colors.spine-audio}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "0.45rem 0.5rem"
---

# Design System: InglesGuide

## Overview

**Creative North Star: "Lecturas graduadas"**

Daily study is a collection of graded readers (Oxford Bookworms, Penguin Readers). Every activity type has its own spine colour, and each day is a shelf: flat, saturated spines standing on a navy plank. The task you are on is pulled off the shelf and shown as a cover, with a band of its colour and its progress set very large. When a task is done its spine goes back on the shelf, desaturated. The system rejects the grey to-do list with one blue accent.

The app is a light, single-user desktop tool (Operate mode, Spanish UI), used for long PDF reading sessions on white pages. So the ground is white paper with navy ink, and colour comes only from activity spines. Everything outside the spines (chrome, controls, text) is navy-tinted neutral. Density is moderate: few elements per view, big numerals, and generous gaps between the shelf and the side column.

The shelf metaphor repeats at every scale: the Hoy shelf, the episode queue in the player, the spine strip inside each Listas box, and the seven-day book stacks in Rutina. Below 760px the spines lie down and stack like books on a table.

**Key Characteristics:**
- White paper ground, navy ink (#16243b), neutrals tinted toward navy.
- Five flat, saturated spine colours, one per activity: PDF red, Audio blue, Video violet, Anki yellow with ink text, Libre green.
- An ink plank (a thick bottom border) under every row or stack of spines.
- One family, Figtree, at weights 400–900 with tabular figures everywhere.
- Square-ish corners (3px and 6px), soft ambient shadows, one ease-out curve.
- Single-stroke lucide icons, coloured by the activity tone.

## Colors

The palette is navy ink on white paper, with colour used only for activity spines.

### Primary
- **Bookbinder Navy** (ink): body text, headings, the primary button, the active tab, the shelf plank, week-bar fills and focus rings. It is the system's only non-activity accent.
- **Slate Navy** (ink-2): primary-button hover, secondary headings, field labels.

### Secondary: the spine set
Each activity is a tone class that sets `--tone`, `--on-tone` and `--tone-tint`. Components read those variables and never hard-code a spine hex.
- **Reader Red** (spine-pdf), white text; tint spine-pdf-tint.
- **Listening Blue** (spine-audio), white text; tint spine-audio-tint. Playlists also take this tone unless the list holds video.
- **Screening Violet** (spine-video), white text; tint spine-video-tint.
- **Flashcard Yellow** (spine-anki), **ink** text, never white; tint spine-anki-tint. When a yellow icon sits on paper it uses **Deep Ochre** (spine-anki-deep) for contrast.
- **Field Green** (spine-libre), white text; tint spine-libre-tint. This is the tone for free-form and custom tasks.

### Neutral
- **Paper** (paper): the app ground, covers, boxes and inputs.
- **Shelf Grey** (shelf): hover fills, notices, the routine editor at rest.
- **Shelf Grey Deep** (shelf-2): progress tracks, empty week bars, the PDF reader backdrop.
- **Rule** (line) and **Rule Strong** (line-strong): hairline dividers and card borders; control borders.
- **Muted Slate** (muted): secondary text, 6.2:1 on paper.
- **Faint Slate** (faint): button hover borders and decoration only. It is 3.0:1 on paper, so not for text.
- **Signal Red** (danger, danger-tint, danger-line): errors, missing files, overdue notes.

### Named Rules
**The Spine Owns the Colour Rule.** Saturated colour appears only through an activity tone: on spines, cover bands, progress fills, icons, swatches and the timer chip. Chrome stays ink and neutral.

**The Read Back Rule.** A finished item is not hidden or struck through. It returns to its row as `filter: saturate(0.25) brightness(1.04)`, and this holds on spines, episodes, box spines and cover bands.

## Typography

**Display Font:** Figtree, self-hosted variable woff2 (300–900, latin and latin-ext), falling back to system-ui
**Body Font:** Figtree
**Label/Mono Font:** ui-monospace / DejaVu Sans Mono, only in the routine editor, `code` and `kbd`

**Character:** One rounded geometric family does all the work. The voice comes from weight contrast: 900 for headings and numerals against 400–600 for running text, the way a reader's cover sets a heavy title over plain copy.

### Hierarchy
- **Figure** (900, 3.5rem, 1, -0.03em): the progress number on the cover ("p. 29") and the media clock (3rem). It drops to 2.75rem / 2rem under 760px.
- **Display** (900, 2.25rem, 1.1): the view title (date on Hoy, Rutina, Biblioteca). 1.75rem under 760px.
- **Headline** (900, 1.75rem, 1.12): the cover title and the player title.
- **Title** (800, 1.125rem): mini-cover titles, box names and the reader title. Spine titles use 700 and are set vertically.
- **Body** (400, 0.9375rem, 1.45): running text. Spine numbers use 900 at 2.25rem.
- **Label** (600–800, 0.8125rem): tabs, buttons, meta lines and section titles (800, ink-2).
- **Spine meta** (800, 0.75rem, +0.04em): the time or label at the foot of a spine.

### Named Rules
**The Tabular Everywhere Rule.** `font-variant-numeric: tabular-nums` is set on body, so clocks, page counts and minutes never jitter.

**The Weight Not Size Rule.** Hierarchy comes from weight (900 against 600) before size. Headings use -0.01em tracking and `text-wrap: balance`.

## Layout

Pages are centred at a maximum of 1440px, with padding 2rem 2.25rem 3rem (1.25rem 1rem 2rem under 760px). Narrow utility pages cap at 44rem. A sticky white top bar (3.75rem) holds the brand, the main nav and the timer chip.

Hoy is a two-column grid: the shelf (minmax(0, 1fr)) and a 21rem side column (week, quick task, time today), with a 3rem gap. Rutina pairs the editor (minmax(26rem, 5fr)) with the week view (6fr). At 1100px both views drop to one column, and Rutina's week view moves above the editor. Library covers use auto-fill at a 13.5rem minimum and boxes at 17rem.

The rhythm runs on literal rem steps rather than tokens: 0.4 and 0.6 inside components, 1 to 1.5 between groups, 2 to 3 between regions.

**The Spines Lie Down Rule.** Under 760px the Hoy shelf turns into a vertical stack. Spines become horizontal bars with titles set horizontally, every second and third bar is nudged right (0.6rem / 0.25rem) like an uneven pile, and the plank thins to 6px. Hover shifts a bar right instead of lifting it.

## Elevation & Depth

Depth here is hybrid. Surfaces are flat paper with hairline borders. Two soft, navy-tinted ambient shadows mark objects that sit off the shelf. Spines get their volume from flat inset shading, not drop shadows.

### Shadow Vocabulary
- **Resting object** (shadow-1): mini covers, boxes and the scrubber thumb at rest.
- **Lifted object** (shadow-2): the pulled-out cover, the player cover, hovered covers and boxes, the autocomplete popover and the PDF page canvas.
- **Spine shading** (`inset -6px 0 0 rgb(0 0 0 / 0.07), inset 1px 0 0 rgb(255 255 255 / 0.18)`; episodes `inset -4px 0 0 rgb(0 0 0 / 0.08)`; lying books `inset 0 -3px 0 rgb(0 0 0 / 0.08)`): the rounded back of a bound spine. Only spine-shaped objects use it.

### Named Rules
**The Soft Lift Rule.** An object leaves the shelf by translating (spines -6px, covers and boxes -3px, the current episode -14px) and taking shadow-2. Hard offset drop shadows are never used.

## Shapes

Corners are nearly square. Use 3px (sm) for spines, books, swatches and week bars, and 6px (md) for buttons, inputs, notices and cards. Spines round only their top corners, since they stand on the plank. Covers are 6px at the top and 3px at the bottom, like a hardback. Pills (999px) are kept for tabs and the timer chip.

The plank is a thick ink bottom border, sized to the scale of the row: 10px on Hoy, 6px on the player queue and the mobile shelf, 5px in boxes, and 4px under Rutina stacks. Missing files show a 45° hatch on the cover band instead of a colour.

## Components

### Buttons
- **Shape:** gently squared (6px), 2.25rem tall; large variant 2.75rem at 1.125rem type.
- **Primary:** ink fill with white 600 text, ink-2 on hover. There is one per view: the cover's action ("Continuar leyendo").
- **Secondary:** paper fill with a line-strong border. On hover the fill turns shelf and the border turns faint; on press it moves down 1px.
- **Ghost / Icon / Danger:** a transparent ghost with a shelf hover; a square 2.25rem icon button; danger keeps the paper fill and uses red text.
- **Play:** a 3rem circle in the audio bar.

### Chips
- **Timer chip:** a pill tinted with the running activity's `--tone-tint`, with a 30% tone border, the tone-coloured icon and a tabular 800 clock.

### Cards / Containers
- **Corner Style:** 6px (covers use 6px over 3px).
- **Background:** paper with a line border; notices are shelf (error notices use danger-tint).
- **Shadow Strategy:** shadow-1 at rest, shadow-2 when lifted (see Elevation).
- **Internal Padding:** 1rem–1.5rem.

### Inputs / Fields
- **Style:** paper fill, line-strong border, 6px corners, padding 0.55rem 0.7rem.
- **Focus:** the border turns ink with a 3px ink ring at 12%. Elsewhere, focus-visible is a 2px ink outline offset 2px.
- **Routine editor:** monospace at 1.7 line height on shelf, switching to paper on focus.

### Navigation
- **Main nav:** muted 600 labels with lucide icons; hover and current turn ink. The current tab gets a 3px ink underline on the top bar's bottom edge. Under 760px the icons and the brand word drop out.
- **Tabs (segmented):** 0.8125rem 600 muted pills; the pressed tab fills ink with white text.

### Shelf (signature)
A row of spines standing on an ink plank. Each spine is a `tone-*` element: tone fill, on-tone text, a 2.25rem 900 order number, a vertical 700 title (two lines at most), spine meta, and a round check at the foot. Spines are 5.5–7.5rem wide, rise 6px on hover and desaturate when done.

### Cover (signature)
The selected task pulled from the shelf: 23rem wide, with a 1.1rem tone band, a headline title, a tone-iconed meta line, a progress figure over a 6px tone progress bar, then the primary button, a "Hecha" check and time spent. It enters with `pull-out` (from 14px down and rotated -1.2°, 260ms ease-out).

### Shelf echoes
- **Episode queue:** 3.25rem episode spines on a 6px plank with staggered heights. The current episode rises 14px with a 3px ink outline.
- **List box:** a card whose top is a strip of 1rem spines (heights 100/93/86%) on a 5px plank, then the name and meta.
- **Week stacks (Rutina):** seven columns of horizontal books, each with its time and title, sitting on a 4px plank.
- **Mini cover (Biblioteca):** a paper card with a 0.6rem tone band, a title (three lines at most), a tone icon in the meta line and a progress bar.

### Reader bar and audio bar
The PDF reader bar is sticky below the top bar with a 5px tone top border, and a 3px progress line on its bottom edge. The audio bar is a tone-tint panel holding the play button and a scrubber with a tone track fill and a paper thumb with a tone ring.

### Annotation layer (PDF)
A transparent layer over the page canvas; every position is a 0..1 fraction of the page, so answers stay put at any zoom. Written answers are **ballpoint blue** (`annotation-ink` `#1d4fd8`, Figtree 600 at 1.4% of the page height) so they never read as printed text; the box grows with the text up to the page edge, then wraps. Highlights are translucent fills with `mix-blend-mode: multiply` (yellow, green, pink, blue) so the print shows through. The page itself stays white in both themes: it is paper, not chrome. Tools (Leer V · Texto T · Resaltar H, swatches, Ocultar respuestas) live in the reader bar.

### Notes panel
A 24rem side sheet on `paper` with a `line` left rule; tabs "Este recurso" / "General" use the same underline as the main nav. The editor is a `shelf`-tinted textarea that turns `paper` on focus. Stamps `[MM:SS]` / `[p. N]` are plain text (Ctrl+M inserts, Ctrl+click jumps). Status ("Guardando…" / "Guardado") sits muted at the bottom right; never a toast.

### Notebook (Cuaderno)
Two columns: a 20rem list (spine-colour swatch, title, relative date, one-line excerpt; General always first) and the editor at `fs-lg`. Removed resources stay listed with "Quitado de la biblioteca" in `danger` and a disabled "Abrir recurso". Below 760px the columns stack.

### Dark theme
`:root[data-theme="dark"]` swaps neutrals for deep navy (`dark-*` tokens) and keeps the spine colours untouched: they are the identity. Text on ink becomes `--on-ink` (paper navy); the shelf plank lightens to `dark-plank` so it still reads as a plank. Preference: Sistema (follows the desktop live) → Claro → Oscuro, from the icon at the right of the top bar.

## Do's and Don'ts

### Do:
- **Do** colour activity surfaces only through a `tone-*` class and `var(--tone)`, `var(--on-tone)`, `var(--tone-tint)`.
- **Do** set yellow (Anki) spines with ink text, and use the deep ochre (#8a6800) for yellow icons on paper.
- **Do** put an ink plank under any row or stack of spines, sized to the row (4–10px).
- **Do** show finished items desaturated in place (`saturate(0.25) brightness(1.04)`).
- **Do** move with `cubic-bezier(0.16, 1, 0.3, 1)` at 200–300ms, and respect reduced motion (the global 1ms override).
- **Do** set progress figures at 900 weight, large and tabular.

### Don't:
- **Don't** use hard offset drop shadows. Depth is shadow-1 and shadow-2 plus inset spine shading.
- **Don't** put kickers or eyebrow labels above titles.
- **Don't** use emoji or glyph icons; use single-stroke lucide icons.
- **Don't** use side-stripe accent bars on cards or list items. Tone appears as a top band, a spine or a swatch.
- **Don't** use gradient text or glass and blur surfaces.
- **Don't** use the faint neutral (#8c95a8) for text; it is 3.0:1 on paper.
- **Don't** introduce a sixth accent outside the five spines and ink.
