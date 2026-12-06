import type { Db } from "../db/db";
import type { MediaKind } from "../library/libraryRepo";

export interface NoteSummary {
  key: string;
  title: string;
  kind: MediaKind | null;
  removed: boolean;
  updated_at: string;
  excerpt: string;
}

export const GENERAL = "general";
export const noteKeyFor = (mediaId: number) => `media:${mediaId}`;

export async function getNote(db: Db, key: string): Promise<string> {
  const [row] = await db.select<{ body: string }>("SELECT body FROM study_notes WHERE key = ?", [key]);
  return row?.body ?? "";
}

/** Una nota en blanco no se guarda: borra la fila. */
export async function saveNote(db: Db, key: string, body: string): Promise<void> {
  if (!body.trim()) {
    await db.execute("DELETE FROM study_notes WHERE key = ?", [key]);
    return;
  }
  await db.execute(
    `INSERT INTO study_notes (key, body) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = datetime('now')`,
    [key, body],
  );
}

const excerptOf = (body: string) => (body.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 80);

export async function listNotes(db: Db, q?: string): Promise<NoteSummary[]> {
  const rows = await db.select<{ key: string; body: string; updated_at: string; title: string | null; kind: MediaKind | null; removed: number | null }>(
    `SELECT n.key, n.body, n.updated_at, m.title, m.kind, m.removed
       FROM study_notes n LEFT JOIN media_items m ON 'media:' || m.id = n.key
      ORDER BY n.key = 'general' DESC, n.updated_at DESC, n.key`,
  );
  const notes = rows.map((r) => ({
    key: r.key,
    title: r.key === GENERAL ? "General" : (r.title ?? "Recurso eliminado"),
    kind: r.kind,
    removed: r.removed === 1,
    updated_at: r.updated_at,
    excerpt: excerptOf(r.body),
    body: r.body,
  }));
  const needle = q?.trim().toLowerCase();
  return notes
    .filter((n) => !needle || n.title.toLowerCase().includes(needle) || n.body.toLowerCase().includes(needle))
    .map(({ body: _, ...n }) => n);
}
