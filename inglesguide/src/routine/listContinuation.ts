export interface Edit {
  from: number;
  to: number;
  insert: string;
  caret: number;
}

/** Sangría, viñeta y casilla opcional: "  - [x] ". */
const ITEM = /^(\s*)- (\[[ xX]\] )?/;

/** Enter en una lista Markdown, como en Obsidian: sigue la lista, o sale de ella si la línea quedó vacía. */
export function continueList(text: string, caret: number): Edit | null {
  const start = text.lastIndexOf("\n", caret - 1) + 1;
  const endNl = text.indexOf("\n", caret);
  const line = text.slice(start, endNl === -1 ? text.length : endNl);
  const m = ITEM.exec(line);
  if (!m || caret - start < m[0].length) return null;
  if (line.slice(m[0].length).trim() === "") return { from: start, to: start + line.length, insert: "", caret: start };
  const insert = `\n${m[1]}- ${m[2] ? "[ ] " : ""}`;
  return { from: caret, to: caret, insert, caret: caret + insert.length };
}
