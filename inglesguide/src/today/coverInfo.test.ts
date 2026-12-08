import { beforeEach, expect, test, vi } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, listCollections, listMedia, rebuildFolderCollections, setProgress } from "../library/libraryRepo";
import { coverInfo, thickness } from "./coverInfo";

let db: Db;
const file = (path: string, kind: "pdf" | "audio_local" | "video_local") => {
  const i = path.lastIndexOf("/");
  return { path, folder: path.slice(0, i), name: path.slice(i + 1), kind };
};

beforeEach(async () => {
  db = await openMemoryDb();
  await importScan(db, [file("/l/Grammar.pdf", "pdf"), file("/p/ep1.mp3", "audio_local"), file("/p/ep2.mp3", "audio_local"), file("/v/clip.mkv", "video_local")]);
  await rebuildFolderCollections(db);
});

const idOf = async (title: string) => (await listMedia(db)).find((m) => m.title === title)!.id;

test("pdf con progreso", async () => {
  const id = await idOf("Grammar");
  await setProgress(db, id, 29, 120);
  expect(await coverInfo(db, { kind: "pdf", target: String(id), anchor: "last" })).toEqual({
    resource: "Grammar", progress: { value: "p. 29", of: "120", ratio: 29 / 120 }, verb: "Continuar leyendo", missing: false, removed: false, note: null, art: "/l/Grammar.pdf",
  });
});

test("pdf sin empezar y página fija", async () => {
  const id = await idOf("Grammar");
  expect(await coverInfo(db, { kind: "pdf", target: String(id), anchor: "last" })).toMatchObject({ progress: null, verb: "Empezar a leer" });
  expect(await coverInfo(db, { kind: "pdf", target: String(id), anchor: "p12" })).toMatchObject({ verb: "Abrir en la página 12" });
});

test("lista: episodio siguiente", async () => {
  await setProgress(db, await idOf("ep1"), 300, 300);
  const col = (await listCollections(db)).find((c) => c.name === "p")!;
  expect(await coverInfo(db, { kind: "playlist", target: String(col.id), anchor: null })).toMatchObject({
    resource: "p", progress: { value: "ep2", of: "2 de 2", ratio: 0.5 }, verb: "Seguir escuchando",
  });
});

test("video con posición", async () => {
  const id = await idOf("clip");
  await setProgress(db, id, 194, 1320);
  expect(await coverInfo(db, { kind: "video", target: String(id), anchor: null })).toMatchObject({
    progress: { value: "3:14", of: "22:00" }, verb: "Seguir viendo",
  });
});

test("recurso faltante o inexistente", async () => {
  const id = await idOf("Grammar");
  await db.execute("UPDATE media_items SET is_missing = 1 WHERE id = ?", [id]);
  expect(await coverInfo(db, { kind: "pdf", target: String(id), anchor: null })).toMatchObject({ missing: true, verb: "Relocalizar" });
  expect(await coverInfo(db, { kind: "pdf", target: "999", anchor: null })).toMatchObject({ resource: null, note: "Este recurso ya no está en la biblioteca." });
});

test("anki, sección y libre", async () => {
  expect(await coverInfo(db, { kind: "anki", target: "Inglés::Phrasal verbs", anchor: null })).toMatchObject({
    resource: "Inglés::Phrasal verbs", verb: "Abrir en Anki", note: null,
  });
  expect(await coverInfo(db, { kind: "seccion", target: "pdfs", anchor: null })).toMatchObject({ resource: "Biblioteca · PDFs", verb: "Abrir la sección" });
  expect(await coverInfo(db, null)).toMatchObject({ resource: null, progress: null, verb: "Empezar" });
});

test("recurso de una sección por su nombre: abre donde quedó, o avisa y lleva a la sección", async () => {
  const id = await idOf("Grammar");
  await setProgress(db, id, 14, 65);
  expect(await coverInfo(db, { kind: "seccion", target: "pdfs", anchor: "grammar" })).toMatchObject({
    resource: "Grammar", progress: { value: "p. 14", of: "65" }, verb: "Continuar leyendo", target: { name: "pdf", mediaId: id, page: "last" },
  });
  const clip = await idOf("clip");
  expect(await coverInfo(db, { kind: "seccion", target: "videos", anchor: "Clip" })).toMatchObject({ resource: "clip", target: { name: "player", mediaId: clip } });
  expect(await coverInfo(db, { kind: "seccion", target: "pdfs", anchor: "clip" })).toMatchObject({
    missing: true, note: 'No encuentro "clip" en la Biblioteca.', verb: "Abrir la sección", target: { name: "library", kind: "pdf" },
  });
});

test("recurso quitado de la biblioteca", async () => {
  const id = await idOf("Grammar");
  await db.execute("UPDATE media_items SET removed = 1 WHERE id = ?", [id]);
  expect(await coverInfo(db, { kind: "pdf", target: String(id), anchor: null })).toMatchObject({
    resource: "Grammar", verb: "Ver en Biblioteca", removed: true, note: "Quitado de la biblioteca: vuelve a agregar su carpeta.",
  });
});

test("estante de PDFs: abre el siguiente libro sin terminar", async () => {
  await importScan(db, [file("/l/Vocab.pdf", "pdf")]);
  await rebuildFolderCollections(db);
  const shelf = (await listCollections(db)).find((c) => c.name === "l")!;
  const link = { kind: "playlist" as const, target: String(shelf.id), anchor: null };
  expect(await coverInfo(db, link)).toMatchObject({
    resource: "l", verb: "Empezar a leer", progress: { value: "Grammar", of: "1 de 2", ratio: 0 },
    target: { name: "pdf", mediaId: await idOf("Grammar"), page: "last" },
  });
  await setProgress(db, await idOf("Grammar"), 120, 120);
  expect(await coverInfo(db, link)).toMatchObject({
    verb: "Seguir leyendo", progress: { value: "Vocab", of: "2 de 2", ratio: 0.5 },
    target: { name: "pdf", mediaId: await idOf("Vocab"), page: "last" },
  });
});

test("estante de PDFs con todo terminado abre el primero", async () => {
  await setProgress(db, await idOf("Grammar"), 120, 120);
  const shelf = (await listCollections(db)).find((c) => c.name === "l")!;
  expect(await coverInfo(db, { kind: "playlist", target: String(shelf.id), anchor: null })).toMatchObject({
    target: { name: "pdf", mediaId: await idOf("Grammar"), page: "last" },
  });
});

test("la portada sale del archivo enlazado, del libro que sigue o del episodio que sigue; no de lo que falta", async () => {
  const db = await openMemoryDb();
  await importScan(db, [
    { path: "/l/A.pdf", folder: "/l", name: "A.pdf", kind: "pdf" },
    { path: "/l/B.pdf", folder: "/l", name: "B.pdf", kind: "pdf" },
    { path: "/v/ep1.mp4", folder: "/v", name: "ep1.mp4", kind: "video_local" },
    { path: "/v/ep2.mp4", folder: "/v", name: "ep2.mp4", kind: "video_local" },
  ]);
  await rebuildFolderCollections(db);
  const media = await listMedia(db);
  const id = (t: string) => media.find((m) => m.title === t)!.id;
  expect((await coverInfo(db, { kind: "pdf", target: String(id("B")), anchor: null })).art).toBe("/l/B.pdf");
  await setProgress(db, id("ep1"), 100, 100);
  const cols = await listCollections(db);
  const col = (n: string) => String(cols.find((c) => c.name === n)!.id);
  expect((await coverInfo(db, { kind: "playlist", target: col("v"), anchor: null })).art).toBe("/v/ep2.mp4");
  expect((await coverInfo(db, { kind: "playlist", target: col("l"), anchor: null })).art).toBe("/l/A.pdf");
  await db.execute("UPDATE media_items SET is_missing = 1 WHERE id = ?", [id("A")]);
  expect((await coverInfo(db, { kind: "pdf", target: String(id("A")), anchor: null })).art).toBeUndefined();
  expect((await coverInfo(db, { kind: "anki", target: "Inglés", anchor: null })).art).toBeUndefined();
});

test("grosor del lomo: páginas, duración o elementos; mide y guarda lo que falta", async () => {
  const db = await openMemoryDb();
  await importScan(db, [
    { path: "/l/Chico.pdf", folder: "/l", name: "Chico.pdf", kind: "pdf" },
    { path: "/l/Grande.pdf", folder: "/l", name: "Grande.pdf", kind: "pdf" },
    { path: "/a/t.mp3", folder: "/a", name: "t.mp3", kind: "audio_local" },
  ]);
  await rebuildFolderCollections(db);
  const media = await listMedia(db);
  const id = (t: string) => String(media.find((m) => m.title === t)!.id);
  await setProgress(db, Number(id("Chico")), 0, 10);
  const extent = vi.fn(async (p: string) => (p.endsWith("Grande.pdf") ? 500 : 60));
  expect(await thickness(db, { kind: "pdf", target: id("Chico"), anchor: null }, extent)).toBe(0);
  expect(await thickness(db, { kind: "pdf", target: id("Grande"), anchor: null }, extent)).toBe(1);
  expect(await thickness(db, { kind: "audio", target: id("t"), anchor: null }, extent)).toBe(0);
  expect(extent).toHaveBeenCalledTimes(2);
  // Ya guardado: no se vuelve a medir.
  await thickness(db, { kind: "pdf", target: id("Grande"), anchor: null }, extent);
  expect(extent).toHaveBeenCalledTimes(2);
  const col = (await listCollections(db)).find((c) => c.name === "l")!;
  expect(await thickness(db, { kind: "playlist", target: String(col.id), anchor: null }, extent)).toBe(0);
  expect(await thickness(db, { kind: "anki", target: "x", anchor: null }, extent)).toBeNull();
  expect(await thickness(db, null, extent)).toBeNull();
});
