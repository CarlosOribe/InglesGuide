import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { setSetting } from "../library/libraryRepo";
import { loadAppearance, setMotion, setSpineStyle, useAppearance } from "./appearance";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  useAppearance.setState({ spine: "liso", motion: "system" });
});

test("lo elegido se guarda y se recupera al abrir", async () => {
  await setSpineStyle(db, "clasico");
  await setMotion(db, "reduced");
  useAppearance.setState({ spine: "liso", motion: "system" });
  await loadAppearance(db);
  expect(useAppearance.getState()).toMatchObject({ spine: "clasico", motion: "reduced" });
  expect(document.documentElement.dataset.motion).toBe("reduced");
});

test("un valor guardado desconocido o roto vuelve al de por defecto", async () => {
  await setSetting(db, "spine_style", "papiro");
  await db.execute("INSERT INTO app_settings (key, value) VALUES ('motion', '{roto')");
  await loadAppearance(db);
  expect(useAppearance.getState()).toMatchObject({ spine: "liso", motion: "system" });
});
