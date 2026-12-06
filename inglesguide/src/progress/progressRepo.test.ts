import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { activateTemplate, addQuickTask, createTemplate, entriesFor, materializeDay, setCompleted } from "../routine/routineRepo";
import { recordSession } from "../timer/sessionsRepo";
import { getThreshold, loadProgress, restWeekdays, setThreshold, weekSeconds } from "./progressRepo";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

async function routine(md: string, from = "2026-12-07") {
  const id = await createTemplate(db, "R", md);
  await activateTemplate(db, id, from);
}
async function doDay(date: string, n: number) {
  await materializeDay(db, date);
  for (const e of (await entriesFor(db, date)).slice(0, n)) await setCompleted(db, e.id, true);
}

test("los días de descanso son los que la rutina activa deja vacíos", async () => {
  expect(await restWeekdays(db)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6])); // sin rutina
  await routine("## Lun–Vie\n- [ ] Leer\n## Sáb\n- [ ] Escuchar");
  expect(await restWeekdays(db)).toEqual(new Set([6]));
});

test("el progreso junta el mapa de 12 semanas, la racha y el récord de toda la historia", async () => {
  await routine("## Lun–Dom\n- [ ] Leer\n- [ ] Escuchar", "2026-09-01");
  for (const d of ["2026-09-01", "2026-09-02", "2026-09-03"]) await doDay(d, 2); // récord viejo, fuera del mapa
  for (const d of ["2026-12-07", "2026-12-08"]) await doDay(d, 2);
  await doDay("2026-12-09", 1);
  const p = await loadProgress(db, "2026-12-09", 0.7);
  expect(p.days).toHaveLength(84);
  expect(p.days.find((d) => d.date === "2026-12-08")).toMatchObject({ kind: "full", done: 2, total: 2 });
  expect(p.days.find((d) => d.date === "2026-12-01")?.kind).toBe("missed"); // no se abrió
  expect(p.current).toBe(2); // hoy (50 %) todavía no corta
  expect(p.record).toBe(3);
  expect(p.metInMap).toBe(2);
});

test("una tarea rápida en un día de descanso cuenta si se hizo", async () => {
  await routine("## Lun–Sáb\n- [ ] Leer");
  await doDay("2026-12-12", 1);
  const id = await addQuickTask(db, "2026-12-13", "Repasar");
  await setCompleted(db, id, true);
  const p = await loadProgress(db, "2026-12-13", 0.7);
  expect(p.days.find((d) => d.date === "2026-12-13")?.kind).toBe("full");
  expect(p.current).toBe(2);
});

test("el tiempo de una semana por actividad, de lunes a domingo", async () => {
  const s = (startedAt: string, activity: "pdf" | "audio", seconds: number) => recordSession(db, { entryId: null, activity, startedAt, seconds });
  await s("2026-12-06T23:00:00", "pdf", 600); // domingo anterior
  await s("2026-12-07T10:00:00", "pdf", 300);
  await s("2026-12-13T21:00:00", "audio", 120);
  await s("2026-12-14T08:00:00", "audio", 999); // lunes siguiente
  expect(await weekSeconds(db, "2026-12-07")).toEqual({ pdf: 300, audio: 120 });
});

test("el umbral se guarda; 70 % por defecto y solo 50, 70 o 100", async () => {
  expect(await getThreshold(db)).toBe(0.7);
  await setThreshold(db, 1);
  expect(await getThreshold(db)).toBe(1);
  await db.execute("UPDATE app_settings SET value = '0.33' WHERE key = 'streak_threshold'");
  expect(await getThreshold(db)).toBe(0.7);
});
