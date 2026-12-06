import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { collectionItems, getMedia, listCollections, listMedia, setProgress } from "../library/libraryRepo";
import { getNote, noteKeyFor, saveNote } from "../notes/notesRepo";
import { addLinks, canonicalUrl, toLocal, videoIdOf } from "./youtubeRepo";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

test("videoIdOf entiende las formas de enlace de YouTube", () => {
  expect(videoIdOf("https://www.youtube.com/watch?v=jNQXAC9IVRw&t=3s")).toBe("jNQXAC9IVRw");
  expect(videoIdOf("https://youtu.be/jNQXAC9IVRw?si=x")).toBe("jNQXAC9IVRw");
  expect(videoIdOf("https://www.youtube.com/shorts/jNQXAC9IVRw")).toBe("jNQXAC9IVRw");
  expect(videoIdOf("https://www.youtube.com/embed/jNQXAC9IVRw")).toBe("jNQXAC9IVRw");
  expect(videoIdOf("https://example.com")).toBeNull();
  expect(canonicalUrl("jNQXAC9IVRw")).toBe("https://www.youtube.com/watch?v=jNQXAC9IVRw");
});

test("guardar enlaces de una lista crea los ítems y la lista, sin duplicar", async () => {
  const entries = [
    { id: "aaaaaaaaaaa", title: "Clase 1" },
    { id: "bbbbbbbbbbb", title: "Clase 2" },
  ];
  const ids = await addLinks(db, entries, { id: "PL1", title: "Curso de inglés" });
  expect(ids).toHaveLength(2);
  const media = await listMedia(db, { kind: "youtube" });
  expect(media.map((m) => [m.title, m.path])).toEqual([
    ["Clase 1", "https://www.youtube.com/watch?v=aaaaaaaaaaa"],
    ["Clase 2", "https://www.youtube.com/watch?v=bbbbbbbbbbb"],
  ]);
  const [list] = await listCollections(db);
  expect(list).toMatchObject({ name: "Curso de inglés", kind: "manual" });
  expect((await collectionItems(db, list.id)).map((m) => m.title)).toEqual(["Clase 1", "Clase 2"]);
  expect(await addLinks(db, entries, { id: "PL1", title: "Curso de inglés" })).toEqual(ids);
  expect(await listMedia(db, { kind: "youtube" })).toHaveLength(2);
  expect(await listCollections(db)).toHaveLength(1);
  await addLinks(db, [{ id: "ccccccccccc", title: "Otra" }], { id: "PL2", title: "Curso de inglés" });
  expect(await listCollections(db)).toHaveLength(2); // mismo título, otra lista
});

test("un enlace suelto no crea lista", async () => {
  await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Suelto" }], null);
  expect(await listCollections(db)).toHaveLength(0);
});

test("descargar un enlace conserva id, avance y notas", async () => {
  const [id] = await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Clase" }], null);
  await setProgress(db, id, 30, 600);
  await saveNote(db, noteKeyFor(id), "[00:30] idea");
  await toLocal(db, id, "/v/InglesGuide/Videos sueltos/Clase.mp4");
  expect(await getMedia(db, id)).toMatchObject({ kind: "video_local", last_position: 30, path: "/v/InglesGuide/Videos sueltos/Clase.mp4", folder: "/v/InglesGuide/Videos sueltos" });
  expect(await getNote(db, noteKeyFor(id))).toBe("[00:30] idea");
});
