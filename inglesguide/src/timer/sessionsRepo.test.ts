import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { addQuickTask, entriesFor } from "../routine/routineRepo";
import { activityFor, recordSession, secondsByActivity } from "./sessionsRepo";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

test("recordSession acumula en la entrada", async () => {
  const id = await addQuickTask(db, "2026-12-07", "X");
  await recordSession(db, { entryId: id, activity: "pdf", startedAt: "2026-12-07T10:00:00", seconds: 60 });
  await recordSession(db, { entryId: id, activity: "pdf", startedAt: "2026-12-07T11:00:00", seconds: 30 });
  expect((await entriesFor(db, "2026-12-07"))[0].seconds_spent).toBe(90);
  expect(await db.select("SELECT seconds FROM study_sessions")).toHaveLength(2);
});

test("sesiones de menos de 5 s se descartan", async () => {
  await recordSession(db, { entryId: null, activity: "custom", startedAt: "2026-12-07T10:00:00", seconds: 3 });
  expect(await db.select("SELECT * FROM study_sessions")).toHaveLength(0);
});

test("activityFor", () => {
  expect(activityFor("playlist")).toBe("audio");
  expect(activityFor("audio")).toBe("audio");
  expect(activityFor("video")).toBe("video");
  expect(activityFor("pdf")).toBe("pdf");
  expect(activityFor("anki")).toBe("anki");
  expect(activityFor("seccion")).toBe("custom");
  expect(activityFor(null)).toBe("custom");
});

test("recordSession no pierde la sesión si la entrada fue borrada", async () => {
  const id = await addQuickTask(db, "2026-12-07", "X");
  await db.execute("DELETE FROM daily_entries WHERE id = ?", [id]);
  await recordSession(db, { entryId: id, activity: "pdf", startedAt: "2026-12-07T10:00:00", seconds: 60 });
  expect(await db.select("SELECT entry_id, seconds FROM study_sessions")).toEqual([{ entry_id: null, seconds: 60 }]);
});

test("secondsByActivity suma solo el día pedido", async () => {
  await recordSession(db, { entryId: null, activity: "pdf", startedAt: "2026-12-07T10:00:00", seconds: 60 });
  await recordSession(db, { entryId: null, activity: "pdf", startedAt: "2026-12-07T23:00:00", seconds: 30 });
  await recordSession(db, { entryId: null, activity: "audio", startedAt: "2026-12-07T11:00:00", seconds: 40 });
  await recordSession(db, { entryId: null, activity: "pdf", startedAt: "2026-12-08T00:10:00", seconds: 99 });
  expect(await secondsByActivity(db, "2026-12-07")).toEqual({ pdf: 90, audio: 40 });
});
