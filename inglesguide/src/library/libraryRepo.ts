import type { Db } from "../db/db";
import type { ScannedFile } from "../lib/tauriCommands";

export type MediaKind = "pdf" | "video_local" | "audio_local" | "youtube";

export interface MediaItem {
  id: number;
  kind: MediaKind;
  title: string;
  path: string;
  folder: string | null;
  last_position: number;
  total_units: number | null;
  status: "new" | "in_progress" | "done";
  is_missing: 0 | 1;
  removed: 0 | 1;
}

export interface Collection {
  id: number;
  name: string;
  kind: "folder" | "manual";
  description: string | null;
}

const BATCH = 50;
const AV = "('video_local','audio_local')";

export const naturalCompare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }).compare;

const chunks = <T>(xs: T[]): T[][] => Array.from({ length: Math.ceil(xs.length / BATCH) }, (_, i) => xs.slice(i * BATCH, (i + 1) * BATCH));
const placeholders = (n: number, cols: number) => Array.from({ length: n }, () => `(${Array(cols).fill("?").join(",")})`).join(",");
const dirname = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";
const basename = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const stripExt = (name: string) => (name.lastIndexOf(".") > 0 ? name.slice(0, name.lastIndexOf(".")) : name);

export async function importScan(db: Db, files: ScannedFile[]): Promise<void> {
  for (const batch of chunks(files)) {
    await db.execute(
      `INSERT INTO media_items (kind, title, path, folder) VALUES ${placeholders(batch.length, 4)}
       ON CONFLICT(path) DO UPDATE SET is_missing = 0, removed = 0`,
      batch.flatMap((f) => [f.kind, stripExt(f.name), f.path, f.folder]),
    );
  }
}

/**
 * Prefijo de los estantes de PDFs en collections.description: una ruta absoluta nunca empieza así,
 * así que una carpeta con audios y PDFs tiene dos listas sin chocar con UNIQUE(kind, description).
 */
export const PDF_SHELF = "pdf:";
export const isPdfShelf = (c: Collection) => c.kind === "folder" && !!c.description?.startsWith(PDF_SHELF);

export async function rebuildFolderCollections(db: Db): Promise<void> {
  await rebuildShelves(db, `kind IN ${AV}`, "");
  await rebuildShelves(db, "kind = 'pdf'", PDF_SHELF);
  await db.execute(
    `DELETE FROM collections WHERE kind = 'folder' AND description NOT LIKE '${PDF_SHELF}%' AND NOT EXISTS
       (SELECT 1 FROM media_items m WHERE m.folder = collections.description AND m.kind IN ${AV} AND m.removed = 0)`,
  );
  await db.execute(
    `DELETE FROM collections WHERE kind = 'folder' AND description LIKE '${PDF_SHELF}%' AND NOT EXISTS
       (SELECT 1 FROM media_items m WHERE m.folder = substr(collections.description, ${PDF_SHELF.length + 1}) AND m.kind = 'pdf' AND m.removed = 0)`,
  );
  await syncYoutubeLinks(db);
}

/** Lista automática con los enlaces de YouTube que no son de una lista de YouTube. */
export const YT_LOOSE = "youtube:sueltos";

export async function syncYoutubeLinks(db: Db): Promise<void> {
  const loose = await db.select<{ id: number; title: string }>(
    `SELECT id, title FROM media_items m WHERE kind = 'youtube' AND removed = 0 AND NOT EXISTS (
       SELECT 1 FROM collection_items ci JOIN collections c ON c.id = ci.collection_id
       WHERE ci.media_id = m.id AND c.kind = 'manual' AND c.description LIKE 'youtube:%' AND c.description != ?)`,
    [YT_LOOSE],
  );
  if (!loose.length) {
    await db.execute("DELETE FROM collections WHERE kind = 'manual' AND description = ?", [YT_LOOSE]);
    return;
  }
  await db.execute("INSERT INTO collections (name, kind, description) VALUES ('Videos de YouTube', 'manual', ?) ON CONFLICT(kind, description) DO NOTHING", [YT_LOOSE]);
  const [{ id }] = await db.select<{ id: number }>("SELECT id FROM collections WHERE kind = 'manual' AND description = ?", [YT_LOOSE]);
  await db.execute("DELETE FROM collection_items WHERE collection_id = ?", [id]);
  const sorted = loose.sort((a, b) => naturalCompare(a.title, b.title));
  for (const batch of chunks(sorted.map((m, i) => [id, m.id, i]))) {
    await db.execute(`INSERT INTO collection_items (collection_id, media_id, position) VALUES ${placeholders(batch.length, 3)}`, batch.flat());
  }
}

/** Una colección por carpeta con los ítems que cumplen `kindSql`, en orden natural. */
async function rebuildShelves(db: Db, kindSql: string, prefix: string): Promise<void> {
  const items = await db.select<MediaItem>(`SELECT * FROM media_items WHERE ${kindSql} AND folder IS NOT NULL AND removed = 0`);
  const byFolder = new Map<string, MediaItem[]>();
  for (const m of items) byFolder.set(m.folder!, [...(byFolder.get(m.folder!) ?? []), m]);

  for (const [folder, list] of byFolder) {
    const key = prefix + folder;
    await db.execute("INSERT INTO collections (name, kind, description) VALUES (?, 'folder', ?) ON CONFLICT(kind, description) DO NOTHING", [
      basename(folder),
      key,
    ]);
    const [{ id }] = await db.select<{ id: number }>("SELECT id FROM collections WHERE kind = 'folder' AND description = ?", [key]);
    await db.execute("DELETE FROM collection_items WHERE collection_id = ?", [id]);
    const sorted = [...list].sort((a, b) => naturalCompare(basename(a.path), basename(b.path)));
    for (const [n, batch] of chunks(sorted).entries()) {
      await db.execute(
        `INSERT INTO collection_items (collection_id, media_id, position) VALUES ${placeholders(batch.length, 3)}`,
        batch.flatMap((m, i) => [id, m.id, n * BATCH + i]),
      );
    }
  }
}

export async function listMedia(db: Db, f: { kind?: MediaKind | "av"; q?: string } = {}): Promise<MediaItem[]> {
  const where: string[] = ["removed = 0"];
  const params: unknown[] = [];
  if (f.kind === "av") where.push("kind IN ('video_local','audio_local','youtube')"); // los enlaces también son videos
  else if (f.kind) {
    where.push("kind = ?");
    params.push(f.kind);
  }
  if (f.q?.trim()) {
    const like = "%" + f.q.trim().replace(/[\\%_]/g, (c) => "\\" + c) + "%";
    where.push("(title LIKE ? ESCAPE '\\' OR path LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  const rows = await db.select<MediaItem>(`SELECT * FROM media_items WHERE ${where.join(" AND ")}`, params);
  return rows.sort((a, b) => naturalCompare(a.title, b.title));
}

export async function listCollections(db: Db): Promise<Collection[]> {
  const rows = await db.select<Collection>("SELECT * FROM collections");
  return rows.sort((a, b) => naturalCompare(a.name, b.name));
}

export function collectionItems(db: Db, collectionId: number): Promise<MediaItem[]> {
  return db.select<MediaItem>(
    "SELECT m.* FROM collection_items ci JOIN media_items m ON m.id = ci.media_id WHERE ci.collection_id = ? ORDER BY ci.position",
    [collectionId],
  );
}

/** Lista de reproducción de un ítem (los estantes de PDFs no son listas de reproducción). */
export async function collectionOf(db: Db, mediaId: number): Promise<number | null> {
  const [row] = await db.select<{ id: number }>(
    `SELECT c.id FROM collection_items ci JOIN collections c ON c.id = ci.collection_id
     WHERE ci.media_id = ? AND coalesce(c.description, '') NOT LIKE '${PDF_SHELF}%' ORDER BY c.kind = 'folder' DESC LIMIT 1`,
    [mediaId],
  );
  return row?.id ?? null;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Recurso de una sección por su título, sin mayúsculas ni tildes; con títulos repetidos, el primero que se agregó. */
export async function findMediaByTitle(db: Db, kind: "pdf" | "av", title: string): Promise<MediaItem | null> {
  const key = fold(title);
  const hits = (await listMedia(db, { kind })).filter((m) => fold(m.title) === key);
  return hits.sort((a, b) => a.id - b.id)[0] ?? null;
}

export async function getMedia(db: Db, id: number): Promise<MediaItem | null> {
  return (await db.select<MediaItem>("SELECT * FROM media_items WHERE id = ?", [id]))[0] ?? null;
}

export async function refreshMissing(db: Db, exists: (paths: string[]) => Promise<boolean[]>): Promise<void> {
  const rows = await db.select<{ id: number; path: string }>("SELECT id, path FROM media_items WHERE kind != 'youtube' AND removed = 0");
  const flags = await exists(rows.map((r) => r.path));
  const missing = rows.filter((_, i) => !flags[i]).map((r) => r.id);
  await db.execute("UPDATE media_items SET is_missing = 0 WHERE kind != 'youtube'");
  for (const batch of chunks(missing)) {
    await db.execute(`UPDATE media_items SET is_missing = 1 WHERE id IN (${batch.map(() => "?").join(",")})`, batch);
  }
}

export async function relocate(db: Db, id: number, newPath: string): Promise<void> {
  // Si un re-escaneo ya indexó el archivo en su nuevo lugar, esa fila se descarta, pero lo que tenga
  // escrito (anotaciones, nota) pasa al ítem que se conserva.
  const [dup] = await db.select<{ id: number }>("SELECT id FROM media_items WHERE path = ? AND id != ?", [newPath, id]);
  if (dup) {
    await db.execute("UPDATE pdf_annotations SET media_id = ? WHERE media_id = ?", [id, dup.id]);
    const [keep, gone] = [`media:${id}`, `media:${dup.id}`];
    await db.execute(
      `INSERT INTO study_notes (key, body) SELECT ?, body FROM study_notes WHERE key = ?
       ON CONFLICT(key) DO UPDATE SET body = study_notes.body || char(10) || char(10) || excluded.body, updated_at = datetime('now')`,
      [keep, gone],
    );
    await db.execute("DELETE FROM study_notes WHERE key = ?", [gone]);
    await db.execute("DELETE FROM media_items WHERE id = ?", [dup.id]);
  }
  await db.execute("UPDATE media_items SET path = ?, folder = ?, is_missing = 0 WHERE id = ?", [newPath, dirname(newPath), id]);
}

// Comparación exacta de prefijo (sensible a mayúsculas, sin comodines de LIKE).
const inside = (col: string) => `(${col} = ? OR substr(${col}, 1, length(?) + 1) = ? || '/')`;

/** Oculta (no borra) los ítems bajo `folder` salvo los de carpetas vigiladas anidadas en `keep`, para que
 *  volver a agregar la carpeta recupere progreso, anotaciones y notas. Nunca toca el disco. */
export async function removeFolder(db: Db, folder: string, keep: string[] = []): Promise<void> {
  const nested = keep.filter((k) => k.startsWith(folder + "/"));
  const exclude = (col: string) => nested.map(() => `AND NOT ${inside(col)}`).join(" ");
  const params = [folder, folder, folder, ...nested.flatMap((k) => [k, k, k])];
  await db.execute(`UPDATE media_items SET removed = 1 WHERE ${inside("path")} ${exclude("path")}`, params);
  await db.execute(`DELETE FROM collections WHERE kind = 'folder' AND ${inside("description")} ${exclude("description")}`, params);
}

export async function setProgress(db: Db, id: number, lastPosition: number, totalUnits?: number): Promise<void> {
  await db.execute(
    `UPDATE media_items SET last_position = ?, total_units = COALESCE(?, total_units),
       status = CASE WHEN COALESCE(?, total_units) > 0 AND ? >= COALESCE(?, total_units) THEN 'done'
                     WHEN ? > 0 THEN 'in_progress' ELSE status END
     WHERE id = ?`,
    [lastPosition, totalUnits ?? null, totalUnits ?? null, lastPosition, totalUnits ?? null, lastPosition, id],
  );
}

export async function getSetting<T>(db: Db, key: string, fallback: T): Promise<T> {
  const [row] = await db.select<{ value: string }>("SELECT value FROM app_settings WHERE key = ?", [key]);
  return row ? (JSON.parse(row.value) as T) : fallback;
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  await db.execute("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [
    key,
    JSON.stringify(value),
  ]);
}
