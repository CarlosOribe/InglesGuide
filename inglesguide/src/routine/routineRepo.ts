import type { Db } from "../db/db";
import { dayOfWeek } from "./dates";
import { parseRoutine, type LinkKind, type ParsedBlock, type ParseResult, type StudyLink } from "./parseRoutine";

export interface RoutineTemplate {
  id: number;
  name: string;
  markdown: string;
  is_active: 0 | 1;
}

export interface DailyEntry {
  id: number;
  date: string;
  source: "routine" | "quick";
  time: string | null;
  title: string;
  link_kind: LinkKind | null;
  link_target: string | null;
  link_anchor: string | null;
  completed: 0 | 1;
  seconds_spent: number;
}

interface BlockRow {
  template_id: number;
  day_of_week: number;
  time: string | null;
  title: string;
  link_kind: LinkKind | null;
  link_target: string | null;
  link_anchor: string | null;
  block_key: string;
  position: number;
}

const BATCH = 50;

export function listTemplates(db: Db): Promise<RoutineTemplate[]> {
  return db.select<RoutineTemplate>("SELECT * FROM routine_templates ORDER BY id");
}

async function activeTemplateId(db: Db): Promise<number | null> {
  const [row] = await db.select<{ id: number }>("SELECT id FROM routine_templates WHERE is_active = 1");
  return row?.id ?? null;
}

async function storeBlocks(db: Db, templateId: number, blocks: ParsedBlock[]): Promise<void> {
  await db.execute("DELETE FROM routine_blocks WHERE template_id = ?", [templateId]);
  for (let i = 0; i < blocks.length; i += BATCH) {
    const batch = blocks.slice(i, i + BATCH);
    await db.execute(
      `INSERT INTO routine_blocks (template_id, day_of_week, time, title, link_kind, link_target, link_anchor, block_key, position)
       VALUES ${batch.map(() => "(?,?,?,?,?,?,?,?,?)").join(",")}`,
      batch.flatMap((b) => [templateId, b.dayOfWeek, b.time, b.title, b.link?.kind ?? null, b.link?.target ?? null, b.link?.anchor ?? null, b.blockKey, b.position]),
    );
  }
}

export async function createTemplate(db: Db, name: string, markdown = ""): Promise<number> {
  const hasActive = (await activeTemplateId(db)) !== null;
  const { lastInsertId: id } = await db.execute("INSERT INTO routine_templates (name, markdown, is_active) VALUES (?, ?, ?)", [
    name,
    markdown,
    hasActive ? 0 : 1,
  ]);
  await storeBlocks(db, id, parseRoutine(markdown).blocks);
  return id;
}

/**
 * Quita las pendientes de rutina de `date` que ya no salen de la plantilla activa y vuelve a materializar.
 * Las completadas, las rápidas y las pendientes que siguen vigentes (con su tiempo acumulado) se conservan.
 */
export async function replacePending(db: Db, date: string): Promise<void> {
  await db.execute(
    `DELETE FROM daily_entries WHERE date = ? AND source = 'routine' AND completed = 0 AND NOT EXISTS (
       SELECT 1 FROM routine_blocks b JOIN routine_templates t ON t.id = b.template_id AND t.is_active = 1
       WHERE b.template_id = daily_entries.template_id AND b.block_key = daily_entries.block_key AND b.day_of_week = ?)`,
    [date, dayOfWeek(date)],
  );
  await materializeDay(db, date);
}

export async function saveTemplate(db: Db, id: number, markdown: string, today: string): Promise<ParseResult> {
  const result = parseRoutine(markdown);
  await db.execute("UPDATE routine_templates SET markdown = ? WHERE id = ?", [markdown, id]);
  await storeBlocks(db, id, result.blocks);
  if ((await activeTemplateId(db)) === id) {
    // Con errores (p. ej. un encabezado a medio escribir) solo se agregan tareas: no se borra nada de hoy.
    if (result.errors.length) await materializeDay(db, today);
    else await replacePending(db, today);
  }
  return result;
}

export async function activateTemplate(db: Db, id: number, today: string): Promise<void> {
  await db.execute("UPDATE routine_templates SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END", [id]);
  await replacePending(db, today);
}

export async function materializeDay(db: Db, date: string): Promise<void> {
  const templateId = await activeTemplateId(db);
  if (templateId === null) return;
  const blocks = await db.select<BlockRow>("SELECT * FROM routine_blocks WHERE template_id = ? AND day_of_week = ? ORDER BY position", [
    templateId,
    dayOfWeek(date),
  ]);
  for (let i = 0; i < blocks.length; i += BATCH) {
    const batch = blocks.slice(i, i + BATCH);
    await db.execute(
      `INSERT OR IGNORE INTO daily_entries (date, template_id, block_key, source, time, title, link_kind, link_target, link_anchor)
       VALUES ${batch.map(() => "(?,?,?,'routine',?,?,?,?,?)").join(",")}`,
      batch.flatMap((b) => [date, templateId, b.block_key, b.time, b.title, b.link_kind, b.link_target, b.link_anchor]),
    );
  }
}

export function entriesFor(db: Db, date: string): Promise<DailyEntry[]> {
  return db.select<DailyEntry>(
    `SELECT id, date, source, time, title, link_kind, link_target, link_anchor, completed, seconds_spent
     FROM daily_entries WHERE date = ? ORDER BY time IS NULL, time, id`,
    [date],
  );
}

export async function blocksForDay(db: Db, day: number): Promise<ParsedBlock[]> {
  const rows = await db.select<BlockRow>(
    `SELECT b.* FROM routine_blocks b JOIN routine_templates t ON t.id = b.template_id
     WHERE t.is_active = 1 AND b.day_of_week = ? ORDER BY b.time IS NULL, b.time, b.position`,
    [day],
  );
  return rows.map((b) => ({
    dayOfWeek: b.day_of_week,
    time: b.time,
    title: b.title,
    link: b.link_kind ? { kind: b.link_kind, target: b.link_target, anchor: b.link_anchor } : null,
    blockKey: b.block_key,
    position: b.position,
  }));
}

export async function addQuickTask(db: Db, date: string, title: string, link: StudyLink | null = null): Promise<number> {
  const { lastInsertId } = await db.execute(
    "INSERT INTO daily_entries (date, source, title, link_kind, link_target, link_anchor) VALUES (?, 'quick', ?, ?, ?, ?)",
    [date, title, link?.kind ?? null, link?.target ?? null, link?.anchor ?? null],
  );
  return lastInsertId;
}

export async function setCompleted(db: Db, entryId: number, completed: boolean): Promise<void> {
  await db.execute("UPDATE daily_entries SET completed = ?, completed_at = CASE WHEN ? THEN datetime('now') END WHERE id = ?", [
    completed ? 1 : 0,
    completed ? 1 : 0,
    entryId,
  ]);
}

export interface PlannedItem {
  link: StudyLink | null;
  completed: boolean;
}

/** Tareas de cada fecha: las guardadas o, si ese día todavía no se abrió, las que prevé la rutina activa. */
export async function weekPlan(db: Db, dates: string[]): Promise<PlannedItem[][]> {
  return Promise.all(
    dates.map(async (date) => {
      const saved = await entriesFor(db, date);
      if (saved.length)
        return saved.map((e) => ({ link: e.link_kind ? { kind: e.link_kind, target: e.link_target, anchor: e.link_anchor } : null, completed: !!e.completed }));
      return (await blocksForDay(db, dayOfWeek(date))).map((b) => ({ link: b.link, completed: false }));
    }),
  );
}
