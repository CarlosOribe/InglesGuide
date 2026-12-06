export const SPEEDS = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5];

/** Paso vecino de velocidad; con `available` (YouTube) solo los pasos que el reproductor admite. */
export function stepSpeed(current: number, dir: -1 | 1, available?: number[]): number {
  const steps = available ? SPEEDS.filter((s) => available.includes(s)) : SPEEDS;
  if (!steps.length) return current;
  const next = dir > 0 ? steps.find((s) => s > current + 1e-9) : [...steps].reverse().find((s) => s < current - 1e-9);
  return next ?? current;
}
