import type { Db } from "../db/db";
import { relocate, syncYoutubeLinks } from "../library/libraryRepo";

const ID = /^[\w-]{11}$/;

/** Id de un video a partir de las formas habituales de enlace, o null. */
export function videoIdOf(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const id =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? (u.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([\w-]+)/.exec(u.pathname)?.[1] ?? "")
        : "";
  return ID.test(id) ? id : null;
}

export const canonicalUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Guarda videos de YouTube como enlaces (sin descargar). Con `list`, forman una lista. Devuelve los ids. */
export async function addLinks(db: Db, entries: { id: string; title: string }[], list: { id: string; title: string } | null): Promise<number[]> {
  const ids: number[] = [];
  for (const e of entries) {
    const path = canonicalUrl(e.id);
    await db.execute("INSERT INTO media_items (kind, title, path, folder) VALUES ('youtube', ?, ?, NULL) ON CONFLICT(path) DO NOTHING", [e.title || e.id, path]);
    const [row] = await db.select<{ id: number }>("SELECT id FROM media_items WHERE path = ?", [path]);
    ids.push(row.id);
  }
  if (list && ids.length) {
    const description = `youtube:${list.id}`; // por id: dos listas pueden llamarse igual
    await db.execute("INSERT INTO collections (name, kind, description) VALUES (?, 'manual', ?) ON CONFLICT(kind, description) DO NOTHING", [list.title, description]);
    const [col] = await db.select<{ id: number }>("SELECT id FROM collections WHERE kind = 'manual' AND description = ?", [description]);
    for (const [i, mediaId] of ids.entries()) {
      await db.execute("INSERT INTO collection_items (collection_id, media_id, position) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET position = excluded.position", [col.id, mediaId, i]);
    }
  }
  await syncYoutubeLinks(db);
  return ids;
}

/** Un enlace ya descargado pasa a ser un video local: mismo id, avance, notas y lista. */
export async function toLocal(db: Db, id: number, filePath: string): Promise<void> {
  await relocate(db, id, filePath);
  // Después de mover: si relocate falla, el ítem sigue siendo un enlace que funciona.
  await db.execute("UPDATE media_items SET kind = 'video_local' WHERE id = ?", [id]);
  await syncYoutubeLinks(db);
}
