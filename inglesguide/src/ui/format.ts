const pad = (n: number) => String(n).padStart(2, "0");

/** 194 → "3:14"; 3723 → "1:02:03". */
export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function fmtMinutes(seconds: number): string {
  const total = Math.floor(seconds / 60);
  const h = Math.floor(total / 60);
  return h ? `${h} h ${total % 60} min` : `${total} min`;
}

const LONG = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });

/** 'YYYY-MM-DD' → "Domingo 6 de diciembre". */
export function longDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const s = LONG.format(new Date(y, m - 1, d)).replace(",", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const EN_DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const EN_MONTH = new Intl.DateTimeFormat("en-GB", { month: "long" });

/** La fecha como se escribe en la pizarra: «Monday, 7th December». */
export function chalkDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y, m - 1, d);
  const suffix = d % 100 >= 11 && d % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th");
  return `${EN_DAY.format(day)}, ${d}${suffix} ${EN_MONTH.format(day)}`;
}
