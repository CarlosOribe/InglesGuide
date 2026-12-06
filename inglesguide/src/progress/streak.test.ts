import { expect, test } from "vitest";
import { classifyDays, mapDates, streaks, type DayStat } from "./streak";

// 2026-12-07 es lunes. Rutina: lunes a sábado (el domingo, 6, es descanso).
const REST = new Set([6]);
const stat = (date: string, done: number, total: number): DayStat => ({ date, done, total });
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => {
  const [y, m, d] = from.split("-").map(Number);
  const x = new Date(y, m - 1, d + i);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
});

test("clasifica cada día: antes de empezar, descanso, sin abrir, cumplido, futuro", () => {
  const days = classifyDays(range("2026-12-06", 8), [stat("2026-12-07", 3, 4), stat("2026-12-08", 1, 4), stat("2026-12-12", 0, 0)], {
    rest: REST, today: "2026-12-12", threshold: 0.7,
  });
  expect(days.map((d) => d.kind)).toEqual(["before", "met", "below", "missed", "missed", "missed", "missed", "future"]);
  expect(days[1]).toMatchObject({ done: 3, total: 4, ratio: 0.75 });
  expect(days[3]).toMatchObject({ done: 0, total: 0, ratio: 0 }); // sin abrir: tareas de la rutina sin hacer
});

test("el descanso no corta; un día de descanso con tareas cumplidas suma", () => {
  const days = classifyDays(range("2026-12-12", 3), [stat("2026-12-12", 2, 2), stat("2026-12-14", 1, 1)], { rest: REST, today: "2026-12-14", threshold: 0.7 });
  expect(days.map((d) => d.kind)).toEqual(["full", "rest", "full"]);
  expect(streaks(days)).toEqual({ current: 2, record: 2 });
  const withSunday = classifyDays(["2026-12-13"], [stat("2026-12-13", 1, 1)], { rest: REST, today: "2026-12-14", threshold: 0.7, first: "2026-12-01" });
  expect(withSunday[0].kind).toBe("full");
});

test("hoy sin cumplir no corta la racha; cumplido, suma", () => {
  const dates = range("2026-12-07", 3);
  const base = [stat("2026-12-07", 1, 1), stat("2026-12-08", 1, 1)];
  const opts = { rest: REST, today: "2026-12-09", threshold: 0.5 };
  expect(streaks(classifyDays(dates, [...base, stat("2026-12-09", 0, 2)], opts)).current).toBe(2);
  expect(streaks(classifyDays(dates, [...base, stat("2026-12-09", 1, 2)], opts)).current).toBe(3);
});

test("el récord es la racha más larga; un día sin abrir o bajo el umbral la corta", () => {
  const dates = range("2026-12-01", 9);
  const stats = [
    stat("2026-12-01", 1, 1), stat("2026-12-02", 1, 1), stat("2026-12-03", 1, 1), stat("2026-12-04", 1, 1),
    // 05 (sábado) sin abrir; 06 domingo de descanso
    stat("2026-12-07", 1, 1), stat("2026-12-08", 1, 3), stat("2026-12-09", 1, 1),
  ];
  const days = classifyDays(dates, stats, { rest: REST, today: "2026-12-09", threshold: 0.7 });
  expect(days.map((d) => d.kind)).toEqual(["full", "full", "full", "full", "missed", "rest", "full", "below", "full"]);
  expect(streaks(days)).toEqual({ current: 1, record: 4 });
});

test("sin datos: todo vacío y racha 0", () => {
  const days = classifyDays(range("2026-12-01", 3), [], { rest: REST, today: "2026-12-03", threshold: 0.7 });
  expect(days.every((d) => d.kind === "before")).toBe(true);
  expect(streaks(days)).toEqual({ current: 0, record: 0 });
});

test("el mapa son 12 semanas de lunes a domingo, terminando en la semana de hoy", () => {
  const dates = mapDates("2026-12-09");
  expect(dates).toHaveLength(84);
  expect(dates[0]).toBe("2026-09-21"); // lunes, 11 semanas antes
  expect(dates[83]).toBe("2026-12-13"); // domingo de esta semana
});
