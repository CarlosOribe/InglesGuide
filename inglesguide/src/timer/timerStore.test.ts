import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { addQuickTask } from "../routine/routineRepo";
import { useTimer } from "./timerStore";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 7, 10, 0, 0));
});
afterEach(async () => {
  await useTimer.getState().stop();
  vi.useRealTimers();
});

test("start con otro activo guarda el anterior", async () => {
  const a = await addQuickTask(db, "2026-12-07", "A");
  const b = await addQuickTask(db, "2026-12-07", "B");
  await useTimer.getState().start(a, "pdf");
  vi.advanceTimersByTime(120_000);
  await useTimer.getState().start(b, "audio");
  expect(await db.select("SELECT entry_id, activity, seconds FROM study_sessions")).toEqual([{ entry_id: a, activity: "pdf", seconds: 120 }]);
  expect(useTimer.getState().entryId).toBe(b);
});

test("tick calcula desde el reloj, no sumando", async () => {
  const a = await addQuickTask(db, "2026-12-07", "A");
  await useTimer.getState().start(a, "pdf");
  vi.setSystemTime(new Date(2026, 11, 7, 10, 5, 0));
  useTimer.getState().tick();
  expect(useTimer.getState().elapsedSeconds).toBe(300);
});

test("stop deja el cronómetro en cero", async () => {
  const a = await addQuickTask(db, "2026-12-07", "A");
  await useTimer.getState().start(a, "pdf");
  vi.advanceTimersByTime(10_000);
  await useTimer.getState().stop();
  expect(useTimer.getState()).toMatchObject({ entryId: null, elapsedSeconds: 0 });
  expect(await db.select("SELECT seconds FROM study_sessions")).toEqual([{ seconds: 10 }]);
});

test("start guarda la etiqueta de la tarea", async () => {
  const a = await addQuickTask(db, "2026-12-07", "A");
  await useTimer.getState().start(a, "pdf", "Gramática");
  expect(useTimer.getState().label).toBe("Gramática");
});
