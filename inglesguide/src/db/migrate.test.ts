import { describe, expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { migrate } from "./migrate";
import { MIGRATIONS } from "./schema";
import { nodeDb, openMemoryDb } from "../test/nodeDb";

describe("migrate", () => {
  test("aplica todas las migraciones una vez", async () => {
    const db = nodeDb(new DatabaseSync(":memory:"));
    expect(await migrate(db, MIGRATIONS)).toBe(MIGRATIONS.length);
    expect(await migrate(db, MIGRATIONS)).toBe(0);
  });

  test("registra versiones en _migrations", async () => {
    const db = await openMemoryDb();
    expect(await db.select("SELECT version FROM _migrations ORDER BY version")).toEqual([{ version: 1 }]);
  });

  test("crea las tablas de la fase 1", async () => {
    const db = await openMemoryDb();
    const rows = await db.select<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const names = rows.map((r) => r.name);
    for (const t of ["media_items", "collections", "collection_items", "routine_templates", "routine_blocks", "daily_entries", "study_sessions", "app_settings"]) {
      expect(names).toContain(t);
    }
  });

  test("rechaza un kind inválido", async () => {
    const db = await openMemoryDb();
    await expect(db.execute("INSERT INTO media_items (kind, title, path) VALUES (?, ?, ?)", ["foo", "x", "/x"])).rejects.toThrow();
  });
});
