import type { Db } from "../db/db";
import { getSetting, setSetting } from "../library/libraryRepo";
import type { Activity } from "../timer/sessionsRepo";
import { localDate } from "../routine/dates";
import { classifyDays, datesBetween, mapDates, streaks, type Day, type DayStat } from "./streak";

export const THRESHOLDS = [0.5, 0.7, 1] as const;
const THRESHOLD_KEY = "streak_threshold";

export async function getThreshold(db: Db): Promise<number> {
  const t = await getSetting<number>(db, THRESHOLD_KEY, 0.7);
  return (THRESHOLDS as readonly number[]).includes(t) ? t : 0.7;
}

export const setThreshold = (db: Db, t: number) => setSetting(db, THRESHOLD_KEY, t);

/** Días de la semana (0 = lunes) en que la rutina activa no tiene tareas. */
export async function restWeekdays(db: Db): Promise<Set<number>> {
  const rows = await db.select<{ d: number }>(
    "SELECT DISTINCT b.day_of_week AS d FROM routine_blocks b JOIN routine_templates t ON t.id = b.template_id WHERE t.is_active = 1",
  );
  const busy = new Set(rows.map((r) => Number(r.d)));
  return new Set([0, 1, 2, 3, 4, 5, 6].filter((d) => !busy.has(d)));
}

export interface Progress {
  /** Las 84 casillas del mapa. */
  days: Day[];
  current: number;
  record: number;
  metInMap: number;
}

export async function loadProgress(db: Db, today: string, threshold: number): Promise<Progress> {
  const rows = await db.select<DayStat>("SELECT date, SUM(completed) AS done, COUNT(*) AS total FROM daily_entries GROUP BY date ORDER BY date");
  const stats = rows.map((r) => ({ date: r.date, done: Number(r.done), total: Number(r.total) }));
  const map = mapDates(today);
  const first = stats.find((s) => s.total > 0)?.date;
  // El récord mira toda la historia, aunque empiece antes del mapa.
  const dates = first && first < map[0] ? datesBetween(first, map[83]) : map;
  const all = classifyDays(dates, stats, { rest: await restWeekdays(db), today, threshold });
  const days = all.slice(-84);
  return { days, ...streaks(all), metInMap: days.filter((d) => d.kind === "met" || d.kind === "full").length };
}

/** Segundos por actividad en la semana que empieza el lunes `monday`. */
export async function weekSeconds(db: Db, monday: string): Promise<Partial<Record<Activity, number>>> {
  const [y, m, d] = monday.split("-").map(Number);
  const next = new Date(y, m - 1, d + 7);
  const end = localDate(next);
  const rows = await db.select<{ activity: Activity; seconds: number }>(
    "SELECT activity, SUM(seconds) AS seconds FROM study_sessions WHERE substr(started_at, 1, 10) >= ? AND substr(started_at, 1, 10) < ? GROUP BY activity",
    [monday, end],
  );
  return Object.fromEntries(rows.map((r) => [r.activity, Number(r.seconds)]));
}
