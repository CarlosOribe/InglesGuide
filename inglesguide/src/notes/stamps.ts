/** Marcas dentro de una nota: `[MM:SS]`, `[H:MM:SS]` o `[p. N]`. El formato es fijo: otras partes de la app lo leen. */
export type Stamp = { kind: "time"; seconds: number } | { kind: "page"; page: number };

const pad = (n: number) => String(n).padStart(2, "0");

export function formatStamp(s: Stamp): string {
  if (s.kind === "page") return `[p. ${s.page}]`;
  const t = Math.max(0, Math.floor(s.seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h ? `[${h}:${pad(m)}:${pad(t % 60)}]` : `[${pad(m)}:${pad(t % 60)}]`;
}

/** Inserta la marca en el cursor; si la línea ya tiene texto, la pone en una línea nueva. */
export function insertStamp(text: string, caret: number, stamp: string): { text: string; caret: number } {
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const prefix = text.slice(lineStart, caret).trim() ? "\n" : "";
  const piece = `${prefix}${stamp} `;
  return { text: text.slice(0, caret) + piece + text.slice(caret), caret: caret + piece.length };
}

const STAMP = /\[(?:(\d+):)?(\d{1,2}):(\d{2})\]|\[p\. (\d+)\]/g;

/** La marca que contiene la posición `pos`, o null. */
export function stampAt(text: string, pos: number): Stamp | null {
  for (const m of text.matchAll(STAMP)) {
    if (pos < m.index! || pos > m.index! + m[0].length) continue;
    if (m[4]) return { kind: "page", page: Number(m[4]) };
    const [h, min, sec] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
    if (sec >= 60 || (m[1] !== undefined && min >= 60)) return null;
    return { kind: "time", seconds: h * 3600 + min * 60 + sec };
  }
  return null;
}
