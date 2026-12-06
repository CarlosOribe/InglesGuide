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
    expect(await db.select("SELECT version FROM _migrations ORDER BY version")).toEqual([{ version: 1 }, { version: 2 }]);
  });

  test("crea las tablas de la fase 1", async () => {
    const db = await openMemoryDb();
    const rows = await db.select<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const names = rows.map((r) => r.name);
    for (const t of ["media_items", "collections", "collection_items", "routine_templates", "routine_blocks", "daily_entries", "study_sessions", "app_settings"]) {
      expect(names).toContain(t);
    }
  });

  test("migración 2 sobre una base de la fase 1", async () => {
    const db = nodeDb(new DatabaseSync(":memory:"));
    await migrate(db, MIGRATIONS.filter((m) => m.version === 1));
    await db.execute("INSERT INTO media_items (kind, title, path) VALUES ('pdf', 'a', '/a.pdf')");
    expect(await migrate(db, MIGRATIONS)).toBe(1);
    expect(await db.select("SELECT title, removed FROM media_items")).toEqual([{ title: "a", removed: 0 }]);
    const names = (await db.select<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(["pdf_annotations", "study_notes"]));
    // Reaplicar las sentencias (p. ej. si se cortó a mitad) no falla.
    await db.execute("DELETE FROM _migrations WHERE version = 2");
    expect(await migrate(db, MIGRATIONS)).toBe(1);
  });

  test("rechaza un kind inválido", async () => {
    const db = await openMemoryDb();
    await expect(db.execute("INSERT INTO media_items (kind, title, path) VALUES (?, ?, ?)", ["foo", "x", "/x"])).rejects.toThrow();
  });
});
