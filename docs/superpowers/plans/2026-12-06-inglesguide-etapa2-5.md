# InglesGuide Etapa 2.5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The routine editor continues lists on Enter, PDF folders show up as shelves under *Listas por carpeta*, and `@seccion:` takes its section colour.

**Architecture:**
- A pure function `continueList` is applied from the textarea's `onKeyDown` with `execCommand("insertText")`.
- PDF folders reuse `collections` (`kind='folder'`, `description='pdf:'+folder`), with no schema change.
- The tones move from a set of video lists to a map `listTones`.

**Tech Stack:** React 19, TS, Vitest + Testing Library, SQLite via `Db`.

**Spec:** `docs/superpowers/specs/2026-12-06-inglesguide-etapa2-5-listas-pdf-y-markdown-design.md`

## Global Constraints
- No schema change; `collections.kind` stays `'folder'|'manual'`.
- The app never modifies user files.
- Ctrl+Z keeps working after an automatic insertion.
- Enter with the `@` suggestions open picks the suggestion.
- Copy is in Spanish:
  - `Lista · <nombre> (PDFs)`
  - `N de M terminados`
  - `Carpeta: <nombre>`
  - `Empezar a leer` / `Seguir leyendo`

## Review Focus
1. **CRLF text or a list with indentation (`  - [ ] x`)** → keeps the indentation and doesn't break the line. Task 1, test `conserva la sangría`.
2. **Enter on a line without a list (`## Lun`)** → normal Enter. Task 1, test `fuera de lista no hace nada`.
3. **A folder with PDFs and audios at once** → two separate lists (audio and PDFs), and the audio list never contains PDFs. Task 2, test `carpeta mixta`.
4. **Re-scanning or adding the folder again** doesn't duplicate PDF shelves. Task 2, test `reconstruir es idempotente`.
5. **A PDF shelf with everything finished** → the task opens the first book, not the player. Task 2, test `todo terminado abre el primero`.

---

### Task 1: The list continues on its own
**Files:**
- Create `inglesguide/src/routine/listContinuation.ts` and `.test.ts`
- Modify `inglesguide/src/routine/RoutineView.tsx`, and its test

**Produces:** `continueList(text: string, caret: number): { from: number; to: number; insert: string; caret: number } | null`

- [ ] **Unit tests:**

| Text and caret | Result |
|---|---|
| `"- [ ] a"` @7 | `{from:7,to:7,insert:"\n- [ ] ",caret:14}` |
| `"- [x] a"` @7 | `insert "\n- [ ] "` |
| `"- [ ] "` @6 | `{from:0,to:6,insert:"",caret:0}` (leaves the list) |
| `"- [ ] ab"` @7 | `insert "\n- [ ] "` (cuts in two) |
| `"  - [ ] a"` | `insert "\n  - [ ] "` (conserva la sangría) |
| `"- a"` | `insert "\n- "` |
| `"## Lun"` | `null` (fuera de lista no hace nada) |
| Caret inside the prefix (`"- [ ] a"` @3) | `null` |

  Multi-line text: only the caret's line counts.
- [ ] **RoutineView:** in the textarea's `onKeyDown`, with no suggestions open and no Shift/Ctrl/Alt:
  - call `continueList`;
  - if the result isn't `null`: `preventDefault`, `setSelectionRange(from,to)`, then try `document.execCommand?.("insertText", false, insert)`;
  - if that returns falsy, compute the text by hand and call the same `setText` that `onChange` uses;
  - finally place the caret.
- [ ] **RoutineView test:** Enter on `- [ ] a` leaves `"- [ ] a\n- [ ] "`. Enter with suggestions open inserts the suggestion.
- [ ] Commit `feat(rutina): la lista sigue sola al pulsar Enter`.

### Task 2: Carpetas de PDFs
**Files:**
- `libraryRepo.ts` (+test)
- `ui/activity.ts` (+test)
- `today/coverInfo.ts` (+test)
- `today/TodayView.tsx`
- `routine/RoutineView.tsx`
- `routine/suggestLinks.ts` (+test)
- `library/LibraryView.tsx`
- `nav/navStore.ts`
- `App.tsx`

**Produces:**
- `PDF_SHELF = "pdf:"`
- `isPdfShelf(c: Collection): boolean`
- `listTones(db): Promise<Map<string, Tone>>`, replacing `videoListIds`
- `toneOfLink(kind, target, tones?: Map<string, Tone>)`
- `CoverInfo.target?: View`
- `View library` with `folder?: string`

- [ ] **Repo tests:**
  - `rebuildFolderCollections` creates one collection per folder with PDFs: `description "pdf:/l"`, name `basename`, natural order.
  - **carpeta mixta** → 2 collections.
  - **reconstruir es idempotente**: two calls give the same ids.
  - A folder that no longer has visible PDFs loses its shelf.
- [ ] **Implement:**
  - add a second pass for `kind = 'pdf'` in `rebuildFolderCollections`, with the same insert/delete logic but using `PDF_SHELF + folder`;
  - extend the orphan cleanup to match `m.folder = substr(description, 5) AND m.kind = 'pdf'`.
- [ ] **Tones:**
  - `listTones` takes the tone of the first item (`toneOfMedia`);
  - `toneOfLink` gives:
    - `seccion pdfs → "pdf"`, `seccion videos → "audio"`;
    - `playlist → tones.get(target) ?? "audio"`.
  - Tests for both.
  - Update the callers in TodayView and RoutineView.
- [ ] **coverInfo:**
  - if the collection `isPdfShelf`:
    - `progress` is the next unfinished book, `of: "k de N"`;
    - `verb` is `"Seguir leyendo"` if any page was read, else `"Empezar a leer"`;
    - `target: {name:"pdf", mediaId: next.id, page:"last"}`;
    - **todo terminado abre el primero**.
  - Test both cases.
  - `TodayView.start`: `const view = cover?.target ?? (link ? resolveLink(link) : null)`.
- [ ] **suggestLinks:** a PDF shelf is labelled `Lista · <nombre> (PDFs)`. Test it.
- [ ] **LibraryView:**
  - the box of a PDF shelf goes to `{name:"library", kind:"pdf", folder}` and says `N de M terminados`;
  - with `folder`, the covers are filtered by `m.folder === folder`, and a chip button `Carpeta: <nombre>` with ✕ clears it;
  - update the empty-state copy to "Agrega una carpeta: cada carpeta se convierte en una lista.";
  - App passes `folder`;
  - test the filter.
- [ ] Commit `feat(biblioteca): carpetas de PDFs como listas y colores de sección`.

### Task 3: Closing
- [ ] Run `pnpm test`, `pnpm tsc --noEmit` and `pnpm build`, and take a screenshot of *Listas por carpeta* in the preview (the preview's `Libros` folder must show up).
- [ ] In the README, under "Formato de la rutina", say that Enter continues the list.
- [ ] Commit `docs: etapa 2.5`.
