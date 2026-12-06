import type { Db } from "../db/db";

export type Rect = [number, number, number, number];
export type AnnColor = "ink" | "yellow" | "green" | "pink" | "blue";
export interface Annotation {
  id: number;
  media_id: number;
  page: number;
  kind: "text" | "highlight";
  rects: Rect[];
  text: string | null;
  color: AnnColor;
}

type Row = Omit<Annotation, "rects"> & { rects_json: string };
const COLS = "id, media_id, page, kind, rects_json, text, color";
const fromRow = ({ rects_json, ...r }: Row): Annotation => ({ ...r, rects: JSON.parse(rects_json) });

export async function listAnnotations(db: Db, mediaId: number, page: number): Promise<Annotation[]> {
  const rows = await db.select<Row>(`SELECT ${COLS} FROM pdf_annotations WHERE media_id = ? AND page = ? ORDER BY id`, [mediaId, page]);
  return rows.map(fromRow);
}

export async function createAnnotation(db: Db, a: Omit<Annotation, "id">): Promise<Annotation> {
  const { lastInsertId } = await db.execute(
    "INSERT INTO pdf_annotations (media_id, page, kind, rects_json, text, color) VALUES (?, ?, ?, ?, ?, ?)",
    [a.media_id, a.page, a.kind, JSON.stringify(a.rects), a.text, a.color],
  );
  return { ...a, id: lastInsertId };
}

export async function updateAnnotation(db: Db, id: number, patch: Partial<Pick<Annotation, "rects" | "text" | "color">>): Promise<void> {
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: unknown[] = [];
  if (patch.rects) sets.push("rects_json = ?"), params.push(JSON.stringify(patch.rects));
  if (patch.text !== undefined) sets.push("text = ?"), params.push(patch.text);
  if (patch.color) sets.push("color = ?"), params.push(patch.color);
  await db.execute(`UPDATE pdf_annotations SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export async function deleteAnnotation(db: Db, id: number): Promise<void> {
  await db.execute("DELETE FROM pdf_annotations WHERE id = ?", [id]);
}

/** Reinserta una anotación borrada con su mismo id (deshacer). */
export async function restoreAnnotation(db: Db, a: Annotation): Promise<void> {
  await db.execute(
    "INSERT OR REPLACE INTO pdf_annotations (id, media_id, page, kind, rects_json, text, color) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [a.id, a.media_id, a.page, a.kind, JSON.stringify(a.rects), a.text, a.color],
  );
}

export async function annotatedPages(db: Db, mediaId: number): Promise<number[]> {
  const rows = await db.select<{ page: number }>("SELECT DISTINCT page FROM pdf_annotations WHERE media_id = ? ORDER BY page", [mediaId]);
  return rows.map((r) => r.page);
}
