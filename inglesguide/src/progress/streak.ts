import { dayOfWeek, localDate } from "../routine/dates";

export interface DayStat {
  date: string;
  done: number;
  total: number;
}

/** before: antes del primer día con tareas · missed: 0 % (o sin abrir) · below: bajo el umbral · met: cumplido · full: 100 %. */
export type DayKind = "before" | "future" | "rest" | "missed" | "below" | "met" | "full";

export interface Day extends DayStat {
  ratio: number;
  kind: DayKind;
  isToday: boolean;
}

export interface ClassifyOpts {
  /** Días de la semana (0 = lunes) sin tareas en la rutina activa. */
  rest: Set<number>;
  today: string;
  threshold: number;
  /** Primer día con tareas guardadas; por defecto, el primero de `stats`. */
  first?: string;
}

export function classifyDays(dates: string[], stats: DayStat[], o: ClassifyOpts): Day[] {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const first = o.first ?? stats.reduce<string | undefined>((m, s) => (s.total > 0 && (!m || s.date < m) ? s.date : m), undefined);
  return dates.map((date) => {
    const s = byDate.get(date);
    const done = s?.done ?? 0;
    const total = s?.total ?? 0;
    const ratio = total ? done / total : 0;
    const base = { date, done, total, ratio, isToday: date === o.today };
    const met = total > 0 && ratio >= o.threshold;
    let kind: DayKind;
    if (date > o.today) kind = "future";
    else if (!first || date < first) kind = "before";
    else if (o.rest.has(dayOfWeek(date)) && !met) kind = "rest";
    else if (met) kind = ratio >= 1 ? "full" : "met";
    else kind = ratio > 0 ? "below" : "missed";
    return { ...base, kind };
  });
}

const counts = (d: Day) => d.kind === "met" || d.kind === "full";
/** No suma ni corta: descanso, o hoy mientras todavía no se cumple. */
const neutral = (d: Day) => d.kind === "rest" || (d.isToday && !counts(d));

export function streaks(days: Day[]): { current: number; record: number } {
  let run = 0;
  let record = 0;
  for (const d of days) {
    if (d.kind === "before" || d.kind === "future" || neutral(d)) continue;
    run = counts(d) ? run + 1 : 0;
    record = Math.max(record, run);
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.kind === "future" || neutral(d)) continue;
    if (!counts(d)) break;
    current++;
  }
  return { current, record };
}

/** Las 84 fechas del mapa: 12 semanas de lunes a domingo, la última es la de `today`. */
export function mapDates(today: string): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const start = new Date(y, m - 1, d - dayOfWeek(today) - 77);
  return Array.from({ length: 84 }, (_, i) => localDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
}

/** Todas las fechas desde `from` hasta `to`, inclusive. */
export function datesBetween(from: string, to: string): string[] {
  const [y, m, d] = from.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; ; i++) {
    const date = localDate(new Date(y, m - 1, d + i));
    if (date > to) return out;
    out.push(date);
  }
}
