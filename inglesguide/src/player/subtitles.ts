export type Cue = { start: number; end: number; text: string };

const TIME_LINE = /^\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
const MIN_CUE = 0.05;

function seconds(stamp: string): number {
  const [hms, ms] = stamp.replace(",", ".").split(".");
  const parts = hms.split(":").map(Number);
  while (parts.length < 3) parts.unshift(0);
  return parts[0] * 3600 + parts[1] * 60 + parts[2] + Number(`0.${ms}`);
}

const clean = (line: string) => line.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

/**
 * Lee VTT o SRT. Los automáticos de YouTube repiten en cada bloque la línea del bloque anterior
 * ("rodante") y añaden bloques de 10 ms: se quitan las líneas repetidas y los bloques vacíos o fugaces.
 */
export function parseSubtitles(text: string): Cue[] {
  const cues: Cue[] = [];
  let prev = new Set<string>();
  for (const block of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => TIME_LINE.test(l));
    if (at < 0) continue;
    const [, a, b] = TIME_LINE.exec(lines[at])!;
    const body = lines.slice(at + 1).map(clean).filter(Boolean);
    const fresh = body.filter((l) => !prev.has(l));
    prev = new Set(body);
    const start = seconds(a);
    const end = seconds(b);
    if (!fresh.length || end - start < MIN_CUE) continue;
    cues.push({ start, end, text: fresh.join(" ") });
  }
  return cues;
}

/** Índice de la frase activa en `t` (búsqueda binaria), o -1 si `t` cae en un hueco. */
export function cueAt(cues: Cue[], t: number): number {
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) lo = mid + 1;
    else hi = mid - 1;
  }
  return hi >= 0 && t < cues[hi].end ? hi : -1;
}

/** Palabras de una frase tal como se ven (con su puntuación). */
export const cueWords = (text: string) => text.split(/\s+/).filter(Boolean);

/** Un tramo de palabras sin la puntuación de los bordes («teacher.» → «teacher»). */
export const capturedText = (words: string[], from: number, to: number) =>
  words.slice(from, to + 1).join(" ").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Ajuste de Configuración: pausar al elegir una palabra del CC (apagado de inicio). */
export const CAPTURE_PAUSE_KEY = "capture_pause";

/**
 * Palabra que se está diciendo en `t`. Los subtítulos solo traen el tiempo de la frase: se reparte
 * según el largo de cada palabra. shortcut: es una estimación; usar tiempos por palabra de whisper si no alcanza.
 */
export function wordAt(cue: Cue, t: number): number {
  const words = cueWords(cue.text);
  const f = (t - cue.start) / Math.max(cue.end - cue.start, 0.001);
  if (f < 0 || f >= 1 || !words.length) return -1;
  const total = words.reduce((n, w) => n + w.length + 1, 0);
  let acc = 0;
  for (let k = 0; k < words.length; k++) {
    acc += words[k].length + 1;
    if (f * total < acc) return k;
  }
  return words.length - 1;
}
