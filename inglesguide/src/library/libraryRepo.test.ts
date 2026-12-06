import { beforeEach, describe, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import type { ScannedFile } from "../lib/tauriCommands";
import {
  collectionItems, collectionOf, getMedia, importScan, listCollections, listMedia, naturalCompare,
  rebuildFolderCollections, refreshMissing, relocate, removeFolder, setProgress, isPdfShelf,
} from "./libraryRepo";

const file = (path: string, kind: ScannedFile["kind"] = "pdf"): ScannedFile => {
  const i = path.lastIndexOf("/");
  return { path, folder: path.slice(0, i), name: path.slice(i + 1), kind };
};

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

describe("libraryRepo", () => {
  test("importScan es idempotente y usa el nombre sin extensión", async () => {
    const files = [file("/l/Unit 1.pdf"), file("/l/b.pdf"), file("/l/c.mp3", "audio_local")];
    await importScan(db, files);
    await importScan(db, files);
    const items = await listMedia(db);
    expect(items).toHaveLength(3);
    expect(items.map((m) => m.title)).toContain("Unit 1");
  });

  test("importScan inserta por lotes de 50", async () => {
    const inserts: string[] = [];
    const spy: Db = {
      select: (s, p) => db.select(s, p),
      execute: (s, p) => {
        if (s.trimStart().startsWith("INSERT")) inserts.push(s);
        return db.execute(s, p);
      },
    };
    await importScan(spy, Array.from({ length: 120 }, (_, i) => file(`/l/${i}.pdf`)));
    expect(inserts).toHaveLength(3);
    expect(await listMedia(db)).toHaveLength(120);
  });

  test("importScan reactiva faltantes", async () => {
    await importScan(db, [file("/l/a.pdf")]);
    await db.execute("UPDATE media_items SET is_missing = 1");
    await importScan(db, [file("/l/a.pdf")]);
    expect((await listMedia(db))[0].is_missing).toBe(0);
  });

  test("listas por carpeta en orden natural", async () => {
    await importScan(db, [
      file("/c/Podcast/ep10.mp3", "audio_local"),
      file("/c/Podcast/ep2.mp3", "audio_local"),
      file("/c/Podcast/ep1.mp3", "audio_local"),
      file("/c/Libros/a.pdf"),
    ]);
    await rebuildFolderCollections(db);
    const cols = (await listCollections(db)).filter((c) => !isPdfShelf(c));
    expect(cols).toHaveLength(1);
    expect(cols[0]).toMatchObject({ kind: "folder", name: "Podcast", description: "/c/Podcast" });
    expect((await collectionItems(db, cols[0].id)).map((m) => m.title)).toEqual(["ep1", "ep2", "ep10"]);
  });

  test("naturalCompare ordena números como números", () => {
    expect(["ep10", "ep2", "Ep1"].sort(naturalCompare)).toEqual(["Ep1", "ep2", "ep10"]);
  });

  test("refreshMissing marca sin borrar", async () => {
    await importScan(db, [file("/l/a.pdf"), file("/l/b.pdf")]);
    await refreshMissing(db, async (paths) => paths.map((p) => p !== "/l/b.pdf"));
    const items = await listMedia(db);
    expect(items).toHaveLength(2);
    expect(items.find((m) => m.path === "/l/b.pdf")!.is_missing).toBe(1);
    expect(items.find((m) => m.path === "/l/a.pdf")!.is_missing).toBe(0);
  });

  test("relocate conserva id y progreso", async () => {
    await importScan(db, [file("/l/a.pdf")]);
    const [{ id }] = await listMedia(db);
    await setProgress(db, id, 29, 100);
    await db.execute("UPDATE media_items SET is_missing = 1");
    await relocate(db, id, "/nuevo/a.pdf");
    expect(await getMedia(db, id)).toMatchObject({ id, last_position: 29, path: "/nuevo/a.pdf", folder: "/nuevo", is_missing: 0 });
  });

  test("setProgress cambia el estado", async () => {
    await importScan(db, [file("/l/a.pdf")]);
    const [{ id }] = await listMedia(db);
    await setProgress(db, id, 3, 10);
    expect((await getMedia(db, id))!.status).toBe("in_progress");
  });

  test("removeFolder escapa LIKE", async () => {
    await importScan(db, [file("/m/Audio_100%/a.mp3", "audio_local"), file("/m/AudioX100Z/b.mp3", "audio_local")]);
    await rebuildFolderCollections(db);
    await removeFolder(db, "/m/Audio_100%");
    expect((await listMedia(db)).map((m) => m.path)).toEqual(["/m/AudioX100Z/b.mp3"]);
    expect((await listCollections(db)).map((c) => c.description)).toEqual(["/m/AudioX100Z"]);
  });

  test("listMedia filtra por tipo y texto", async () => {
    await importScan(db, [file("/l/Unit 3.pdf"), file("/l/v.mp4", "video_local"), file("/l/a.mp3", "audio_local")]);
    expect(await listMedia(db, { kind: "av" })).toHaveLength(2);
    expect((await listMedia(db, { q: "unit" })).map((m) => m.title)).toEqual(["Unit 3"]);
    expect(await listMedia(db, { kind: "pdf" })).toHaveLength(1);
  });

  test("collectionOf devuelve la lista de carpeta de un ítem", async () => {
    await importScan(db, [file("/c/P/ep1.mp3", "audio_local"), file("/c/a.pdf")]);
    await rebuildFolderCollections(db);
    const items = await listMedia(db);
    const col = (await listCollections(db)).find((c) => !isPdfShelf(c))!;
    expect(await collectionOf(db, items.find((m) => m.title === "ep1")!.id)).toBe(col.id);
    expect(await collectionOf(db, items.find((m) => m.title === "a")!.id)).toBeNull();
  });

  test("relocate sobre una ruta ya indexada conserva el ítem original", async () => {
    await importScan(db, [file("/v/a.pdf")]);
    const [{ id }] = await listMedia(db);
    await setProgress(db, id, 29, 100);
    await importScan(db, [file("/n/a.pdf")]);
    await relocate(db, id, "/n/a.pdf");
    expect(await listMedia(db)).toEqual([expect.objectContaining({ id, path: "/n/a.pdf", last_position: 29 })]);
  });

  test("removeFolder distingue mayúsculas", async () => {
    await importScan(db, [file("/h/Ingles/a.mp3", "audio_local"), file("/h/ingles/b.mp3", "audio_local")]);
    await removeFolder(db, "/h/Ingles");
    expect((await listMedia(db)).map((m) => m.path)).toEqual(["/h/ingles/b.mp3"]);
  });

  test("removeFolder respeta carpetas vigiladas anidadas", async () => {
    await importScan(db, [file("/a/x.mp3", "audio_local"), file("/a/b/y.mp3", "audio_local")]);
    await rebuildFolderCollections(db);
    await removeFolder(db, "/a", ["/a/b"]);
    expect((await listMedia(db)).map((m) => m.path)).toEqual(["/a/b/y.mp3"]);
    expect((await listCollections(db)).map((c) => c.description)).toEqual(["/a/b"]);
  });

  test("quitar carpeta oculta y no borra", async () => {
    await importScan(db, [file("/l/a.pdf"), file("/m/b.pdf")]);
    const id = (await listMedia(db)).find((m) => m.path === "/l/a.pdf")!.id;
    await removeFolder(db, "/l");
    expect((await listMedia(db)).map((m) => m.path)).toEqual(["/m/b.pdf"]);
    expect(await getMedia(db, id)).toMatchObject({ id, removed: 1 });
  });

  test("volver a agregar la carpeta recupera id y anotaciones", async () => {
    await importScan(db, [file("/l/a.pdf")]);
    const [{ id }] = await listMedia(db);
    await setProgress(db, id, 12, 50);
    await db.execute("INSERT INTO pdf_annotations (media_id, page, kind, rects_json, text, color) VALUES (?, 1, 'text', '[[0,0,0.1,0.1]]', 'x', 'ink')", [id]);
    await removeFolder(db, "/l");
    await importScan(db, [file("/l/a.pdf")]);
    expect(await listMedia(db)).toEqual([expect.objectContaining({ id, removed: 0, last_position: 12 })]);
    expect(await db.select("SELECT media_id FROM pdf_annotations")).toEqual([{ media_id: id }]);
  });

  test("relocalizar sobre un duplicado mueve anotaciones y nota", async () => {
    await importScan(db, [file("/v/a.pdf")]);
    const [{ id: a }] = await listMedia(db);
    await importScan(db, [file("/n/a.pdf")]);
    const b = (await listMedia(db)).find((m) => m.path === "/n/a.pdf")!.id;
    await db.execute("INSERT INTO pdf_annotations (media_id, page, kind, rects_json, color) VALUES (?, 2, 'highlight', '[[0,0,0.1,0.1]]', 'yellow')", [b]);
    await db.execute("INSERT INTO study_notes (key, body) VALUES (?, 'a'), (?, 'b')", [`media:${a}`, `media:${b}`]);
    await relocate(db, a, "/n/a.pdf");
    expect(await getMedia(db, b)).toBeNull();
    expect(await db.select("SELECT media_id FROM pdf_annotations")).toEqual([{ media_id: a }]);
    expect(await db.select("SELECT key, body FROM study_notes")).toEqual([{ key: `media:${a}`, body: "a\n\nb" }]);
  });

  test("relocalizar sobre un duplicado sin nota propia adopta la del duplicado", async () => {
    await importScan(db, [file("/v/a.pdf"), file("/n/a.pdf")]);
    const items = await listMedia(db);
    const a = items.find((m) => m.path === "/v/a.pdf")!.id;
    const b = items.find((m) => m.path === "/n/a.pdf")!.id;
    await db.execute("INSERT INTO study_notes (key, body) VALUES (?, 'b')", [`media:${b}`]);
    await relocate(db, a, "/n/a.pdf");
    expect(await db.select("SELECT key, body FROM study_notes")).toEqual([{ key: `media:${a}`, body: "b" }]);
  });

  test("rebuildFolderCollections ignora ocultos", async () => {
    await importScan(db, [file("/p/ep1.mp3", "audio_local")]);
    await rebuildFolderCollections(db);
    await removeFolder(db, "/p");
    await rebuildFolderCollections(db);
    expect(await listCollections(db)).toEqual([]);
  });

  test("carpetas de PDFs: un estante por carpeta, en orden natural", async () => {
    await importScan(db, [file("/l/Unit 10.pdf"), file("/l/Unit 2.pdf")]);
    await rebuildFolderCollections(db);
    const [c] = await listCollections(db);
    expect(c).toMatchObject({ name: "l", kind: "folder", description: "pdf:/l" });
    expect(isPdfShelf(c)).toBe(true);
    expect((await collectionItems(db, c.id)).map((m) => m.title)).toEqual(["Unit 2", "Unit 10"]);
  });

  test("carpeta mixta: una lista de audio y un estante de PDFs, sin mezclar", async () => {
    await importScan(db, [file("/c/libro.pdf"), file("/c/cd1.mp3", "audio_local")]);
    await rebuildFolderCollections(db);
    const cols = await listCollections(db);
    expect(cols).toHaveLength(2);
    const audio = cols.find((c) => !isPdfShelf(c))!;
    expect((await collectionItems(db, audio.id)).map((m) => m.kind)).toEqual(["audio_local"]);
  });

  test("reconstruir es idempotente y quita estantes sin PDFs visibles", async () => {
    await importScan(db, [file("/l/a.pdf"), file("/m/b.pdf")]);
    await rebuildFolderCollections(db);
    const before = (await listCollections(db)).map((c) => c.id);
    await rebuildFolderCollections(db);
    expect((await listCollections(db)).map((c) => c.id)).toEqual(before);
    await removeFolder(db, "/m");
    await rebuildFolderCollections(db);
    expect((await listCollections(db)).map((c) => c.description)).toEqual(["pdf:/l"]);
  });
});
