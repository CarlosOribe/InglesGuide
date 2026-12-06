import type { Db } from "../db/db";
import { allowAssetPath, pathsExist, scanFolder, type ScannedFile } from "../lib/tauriCommands";
import { getMedia, getSetting, importScan, listMedia, rebuildFolderCollections, refreshMissing, relocate, removeFolder, setSetting } from "./libraryRepo";

const WATCHED = "watched_folders";

const KIND_BY_EXT: Record<string, ScannedFile["kind"]> = {
  pdf: "pdf",
  mp4: "video_local",
  mkv: "video_local",
  webm: "video_local",
  mp3: "audio_local",
  m4a: "audio_local",
  wav: "audio_local",
};
export const MEDIA_EXTENSIONS = Object.keys(KIND_BY_EXT);

export function kindFromPath(path: string): ScannedFile["kind"] | null {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? (KIND_BY_EXT[name.slice(dot + 1).toLowerCase()] ?? null) : null;
}

const watched = (db: Db) => getSetting<string[]>(db, WATCHED, []);

async function indexFolder(db: Db, folder: string) {
  await allowAssetPath(folder, true);
  await importScan(db, await scanFolder(folder));
}

export async function addFolder(db: Db, folder: string): Promise<void> {
  await indexFolder(db, folder);
  await rebuildFolderCollections(db);
  const list = await watched(db);
  if (!list.includes(folder)) await setSetting(db, WATCHED, [...list, folder]);
}

export async function addFiles(db: Db, paths: string[]): Promise<void> {
  const files: ScannedFile[] = [];
  for (const path of paths) {
    const kind = kindFromPath(path);
    if (!kind) continue;
    await allowAssetPath(path, false);
    const i = path.lastIndexOf("/");
    files.push({ path, folder: path.slice(0, i) || "/", name: path.slice(i + 1), kind });
  }
  await importScan(db, files);
  await rebuildFolderCollections(db);
}

export async function rescanAll(db: Db): Promise<void> {
  for (const folder of await watched(db)) await indexFolder(db, folder);
  await rebuildFolderCollections(db);
  await refreshMissing(db, pathsExist);
}

/** Solo olvida las referencias en la base: nunca toca los archivos del disco. */
export async function forgetFolder(db: Db, folder: string): Promise<void> {
  const rest = (await watched(db)).filter((f) => f !== folder);
  await removeFolder(db, folder, rest);
  await setSetting(db, WATCHED, rest);
}

export async function relocateItem(db: Db, id: number, newPath: string): Promise<void> {
  await allowAssetPath(newPath, false);
  await relocate(db, id, newPath);
  await rebuildFolderCollections(db);
}

/** Tras un error al abrir un archivo: si ya no existe en disco lo marca como faltante (sin borrar sus datos). */
export async function markIfMissing(db: Db, id: number): Promise<boolean> {
  const item = await getMedia(db, id);
  if (!item) return false;
  const [exists] = await pathsExist([item.path]);
  if (exists) return false;
  await db.execute("UPDATE media_items SET is_missing = 1 WHERE id = ?", [id]);
  return true;
}

/** El alcance del protocolo de assets no persiste entre ejecuciones: se reabre al arrancar. */
export async function restoreAssetScope(db: Db): Promise<void> {
  const folders = await watched(db);
  for (const f of folders) await allowAssetPath(f, true);
  for (const m of await listMedia(db)) {
    if (m.kind !== "youtube" && !folders.some((f) => m.path.startsWith(f + "/"))) await allowAssetPath(m.path, false);
  }
}
