export const DAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/** 'YYYY-MM-DD' en hora local (toISOString usaría UTC y cambiaría de día de noche). */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 0 = Lunes … 6 = Domingo. */
export function dayOfWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}
