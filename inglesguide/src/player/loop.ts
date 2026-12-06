/** Bucle A–B: herramienta del momento, no se guarda. */
export type Loop = { a: number | null; b: number | null };

export const NO_LOOP: Loop = { a: null, b: null };
const MIN_SPAN = 0.5;

export function mark(loop: Loop, which: "a" | "b", t: number): Loop {
  const next = { ...loop, [which]: t };
  if (next.a === null || next.b === null) return next;
  // Un tramo demasiado corto: se ignora la B; una A nueva empieza un bucle desde cero.
  if (Math.abs(next.b - next.a) < MIN_SPAN) return which === "b" ? loop : { a: t, b: null };
  return next.b < next.a ? { a: next.b, b: next.a } : next;
}

/** A dónde saltar: a A en cuanto se pasa B. Fuera del tramo (antes de A) no hace nada. */
export function loopTarget(loop: Loop, t: number): number | null {
  return loop.a !== null && loop.b !== null && t >= loop.b ? loop.a : null;
}
