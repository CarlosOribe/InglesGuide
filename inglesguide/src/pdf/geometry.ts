import type { Rect } from "./annotationsRepo";

/** Altura de letra de las respuestas, como fracción de la altura de la página (≈ 12 pt en A4). */
export const TEXT_SIZE = 0.014;
const MIN_DRAG_PX = 4;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Píxeles de la página en pantalla → coordenadas 0..1, recortadas a la página. */
export function toNorm(px: { x: number; y: number; w: number; h: number }, page: { w: number; h: number }): Rect {
  const x0 = clamp01(px.x / page.w);
  const y0 = clamp01(px.y / page.h);
  const x1 = clamp01((px.x + px.w) / page.w);
  const y1 = clamp01((px.y + px.h) / page.h);
  return [round(x0), round(y0), round(x1 - x0), round(y1 - y0)];
}

/** Rectángulo de un arrastre (en cualquier sentido); null si fue apenas un clic. */
export function rectFromDrag(a: { x: number; y: number }, b: { x: number; y: number }, page: { w: number; h: number }): Rect | null {
  const w = Math.abs(b.x - a.x);
  const h = Math.abs(b.y - a.y);
  if (Math.max(w, h) < MIN_DRAG_PX) return null;
  return toNorm({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w, h }, page);
}

const p = (n: number) => `${round(n * 100)}%`;
export const pct = ([x, y, w, h]: Rect) => ({ left: p(x), top: p(y), width: p(w), height: p(h) });
