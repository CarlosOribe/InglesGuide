import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, listMedia, removeFolder } from "../library/libraryRepo";
import { getNote, listNotes, noteKeyFor, saveNote } from "./notesRepo";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

test("getNote de una clave inexistente es vacío; saveNote guarda", async () => {
  expect(await getNote(db, "general")).toBe("");
  await saveNote(db, "general", "hola");
  expect(await getNote(db, "general")).toBe("hola");
  expect(noteKeyFor(12)).toBe("media:12");
});

test("guardar en blanco borra la fila", async () => {
  await saveNote(db, "general", "hola");
  await saveNote(db, "general", "  \n ");
  expect(await db.select("SELECT * FROM study_notes")).toEqual([]);
});

test("listNotes: General primero, luego por fecha, con título, tipo y ocultos", async () => {
  await importScan(db, [
    { path: "/l/Grammar.pdf", folder: "/l", name: "Grammar.pdf", kind: "pdf" },
    { path: "/p/ep4.mp3", folder: "/p", name: "ep4.mp3", kind: "audio_local" },
  ]);
  const media = await listMedia(db);
  const g = media.find((m) => m.title === "Grammar")!.id;
  const e = media.find((m) => m.title === "ep4")!.id;
  await saveNote(db, noteKeyFor(g), "\n  Unit 14: present perfect continuous con un texto que es bastante más largo que ochenta caracteres para recortar");
  await saveNote(db, noteKeyFor(e), "[03:14] come up with");
  await saveNote(db, "general", "vocabulario");
  await saveNote(db, noteKeyFor(999), "huérfana");
  await db.execute("UPDATE study_notes SET updated_at = '2026-01-01' WHERE key = ?", [noteKeyFor(g)]);
  await db.execute("UPDATE study_notes SET updated_at = '2026-01-02' WHERE key = ?", [noteKeyFor(999)]);
  await removeFolder(db, "/p");

  const list = await listNotes(db);
  expect(list.map((n) => n.key)).toEqual(["general", noteKeyFor(e), noteKeyFor(999), noteKeyFor(g)]);
  expect(list[0]).toMatchObject({ title: "General", kind: null, removed: false, excerpt: "vocabulario" });
  expect(list[1]).toMatchObject({ title: "ep4", kind: "audio_local", removed: true });
  expect(list[2]).toMatchObject({ title: "Recurso eliminado", kind: null });
  expect(list[3].excerpt).toHaveLength(80);
  expect(list[3].excerpt.startsWith("Unit 14")).toBe(true);
});

test("listNotes filtra por cuerpo o título sin distinguir mayúsculas", async () => {
  await importScan(db, [{ path: "/l/Grammar.pdf", folder: "/l", name: "Grammar.pdf", kind: "pdf" }]);
  const [{ id }] = await listMedia(db);
  await saveNote(db, noteKeyFor(id), "unit 14");
  await saveNote(db, "general", "Phrasal verbs");
  expect((await listNotes(db, "PHRASAL")).map((n) => n.key)).toEqual(["general"]);
  expect((await listNotes(db, "gram")).map((n) => n.key)).toEqual([noteKeyFor(id)]);
});
