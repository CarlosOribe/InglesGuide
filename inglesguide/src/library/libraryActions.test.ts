import { beforeEach, expect, test, vi } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import * as cmd from "../lib/tauriCommands";
import { getSetting, importScan, listCollections, listMedia } from "./libraryRepo";
import { addFiles, addFolder, forgetFolder, kindFromPath, markIfMissing, relocateItem, rescanAll, restoreAssetScope } from "./libraryActions";

vi.mock("../lib/tauriCommands", () => ({
  scanFolder: vi.fn(),
  pathsExist: vi.fn(),
  allowAssetPath: vi.fn(async () => {}),
}));
const scanFolder = vi.mocked(cmd.scanFolder);
const pathsExist = vi.mocked(cmd.pathsExist);
const allowAssetPath = vi.mocked(cmd.allowAssetPath);

const PODCAST: cmd.ScannedFile[] = [
  { path: "/c/Podcast/ep2.mp3", folder: "/c/Podcast", name: "ep2.mp3", kind: "audio_local" },
  { path: "/c/Podcast/ep1.mp3", folder: "/c/Podcast", name: "ep1.mp3", kind: "audio_local" },
];

let db: Db;
beforeEach(async () => {
  vi.clearAllMocks();
  db = await openMemoryDb();
  scanFolder.mockResolvedValue(PODCAST);
});

test("addFolder abre el alcance, indexa, arma listas y recuerda la carpeta una sola vez", async () => {
  await addFolder(db, "/c/Podcast");
  await addFolder(db, "/c/Podcast");
  expect(scanFolder).toHaveBeenCalledTimes(2);
  expect(allowAssetPath).toHaveBeenCalledWith("/c/Podcast", true);
  expect(await getSetting(db, "watched_folders", [])).toEqual(["/c/Podcast"]);
  expect(await listMedia(db)).toHaveLength(2);
  expect(await listCollections(db)).toHaveLength(1);
});

test("addFiles indexa archivos sueltos según su extensión", async () => {
  await addFiles(db, ["/d/Libro.PDF", "/d/clip.webm", "/d/nota.txt"]);
  expect((await listMedia(db)).map((m) => [m.title, m.kind])).toEqual([["clip", "video_local"], ["Libro", "pdf"]]);
  expect(allowAssetPath).toHaveBeenCalledWith("/d/Libro.PDF", false);
  expect(allowAssetPath).not.toHaveBeenCalledWith("/d/nota.txt", false);
});

test("kindFromPath", () => {
  expect(kindFromPath("/a/b.M4A")).toBe("audio_local");
  expect(kindFromPath("/a/b.mkv")).toBe("video_local");
  expect(kindFromPath("/a/b")).toBeNull();
});

test("forgetFolder no llama a ningún comando de disco y quita los ítems", async () => {
  await addFolder(db, "/c/Podcast");
  vi.clearAllMocks();
  await forgetFolder(db, "/c/Podcast");
  expect(scanFolder).not.toHaveBeenCalled();
  expect(pathsExist).not.toHaveBeenCalled();
  expect(await listMedia(db)).toEqual([]);
  expect(await getSetting(db, "watched_folders", ["x"])).toEqual([]);
});

test("rescanAll marca faltantes", async () => {
  await addFolder(db, "/c/Podcast");
  scanFolder.mockResolvedValue([PODCAST[1]]);
  pathsExist.mockImplementation(async (paths) => paths.map((p) => p !== "/c/Podcast/ep2.mp3"));
  await rescanAll(db);
  expect((await listMedia(db)).find((m) => m.title === "ep2")!.is_missing).toBe(1);
});

test("restoreAssetScope abre carpetas recordadas y archivos sueltos fuera de ellas", async () => {
  await addFolder(db, "/c/Podcast");
  await importScan(db, [{ path: "/suelto/a.pdf", folder: "/suelto", name: "a.pdf", kind: "pdf" }]);
  vi.clearAllMocks();
  await restoreAssetScope(db);
  expect(allowAssetPath.mock.calls).toEqual([["/c/Podcast", true], ["/suelto/a.pdf", false]]);
});

test("relocateItem abre el alcance del archivo nuevo", async () => {
  await importScan(db, [{ path: "/v/a.pdf", folder: "/v", name: "a.pdf", kind: "pdf" }]);
  const [{ id }] = await listMedia(db);
  await relocateItem(db, id, "/n/a.pdf");
  expect(allowAssetPath).toHaveBeenCalledWith("/n/a.pdf", false);
  expect((await listMedia(db))[0].path).toBe("/n/a.pdf");
});

test("markIfMissing marca el ítem si el archivo ya no existe", async () => {
  await importScan(db, [{ path: "/v/a.pdf", folder: "/v", name: "a.pdf", kind: "pdf" }]);
  const [{ id }] = await listMedia(db);
  pathsExist.mockResolvedValue([false]);
  expect(await markIfMissing(db, id)).toBe(true);
  expect((await listMedia(db))[0].is_missing).toBe(1);
  pathsExist.mockResolvedValue([true]);
  await db.execute("UPDATE media_items SET is_missing = 0");
  expect(await markIfMissing(db, id)).toBe(false);
  expect((await listMedia(db))[0].is_missing).toBe(0);
});

test("forgetFolder conserva carpetas vigiladas anidadas", async () => {
  scanFolder.mockResolvedValueOnce([{ path: "/a/x.mp3", folder: "/a", name: "x.mp3", kind: "audio_local" }]);
  await addFolder(db, "/a");
  scanFolder.mockResolvedValueOnce([{ path: "/a/b/y.mp3", folder: "/a/b", name: "y.mp3", kind: "audio_local" }]);
  await addFolder(db, "/a/b");
  await forgetFolder(db, "/a");
  expect((await listMedia(db)).map((m) => m.path)).toEqual(["/a/b/y.mp3"]);
  expect(await getSetting(db, "watched_folders", [])).toEqual(["/a/b"]);
});
