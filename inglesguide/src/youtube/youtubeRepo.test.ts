import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { collectionItems, getMedia, listCollections, listMedia, rebuildFolderCollections, setProgress } from "../library/libraryRepo";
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

const ytLoose = async () => (await listCollections(db)).find((c) => c.name === "Videos de YouTube");

test("los enlaces sueltos forman la lista «Videos de YouTube»", async () => {
  await addLinks(db, [{ id: "bbbbbbbbbbb", title: "Zeta" }], null);
  await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Alfa" }], null);
  await addLinks(db, [{ id: "ccccccccccc", title: "De una lista" }], { id: "PL1", title: "Curso" });
  const loose = await ytLoose();
  expect(loose).toMatchObject({ kind: "manual" });
  expect((await collectionItems(db, loose!.id)).map((m) => m.title)).toEqual(["Alfa", "Zeta"]);
});

test("un enlace guardado antes de esta lista también aparece (al reconstruir las listas)", async () => {
  await db.execute("INSERT INTO media_items (kind, title, path) VALUES ('youtube', 'Viejo', 'https://www.youtube.com/watch?v=ddddddddddd')");
  await rebuildFolderCollections(db);
  expect((await collectionItems(db, (await ytLoose())!.id)).map((m) => m.title)).toEqual(["Viejo"]);
});

test("al descargar el último enlace suelto, la lista desaparece", async () => {
  const [id] = await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Clase" }], null);
  await toLocal(db, id, "/v/InglesGuide/Videos sueltos/Clase.mp4");
  expect(await ytLoose()).toBeUndefined();
});

test("descargar un enlace conserva id, avance y notas", async () => {
  const [id] = await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Clase" }], null);
  await setProgress(db, id, 30, 600);
  await saveNote(db, noteKeyFor(id), "[00:30] idea");
  await toLocal(db, id, "/v/InglesGuide/Videos sueltos/Clase.mp4");
  expect(await getMedia(db, id)).toMatchObject({ kind: "video_local", last_position: 30, path: "/v/InglesGuide/Videos sueltos/Clase.mp4", folder: "/v/InglesGuide/Videos sueltos" });
  expect(await getNote(db, noteKeyFor(id))).toBe("[00:30] idea");
});
