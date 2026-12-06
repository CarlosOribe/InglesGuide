import type { Db } from "./db";

export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

// shortcut: migraciones sin transacción (el pool de tauri-plugin-sql puede repartir BEGIN/COMMIT
// entre conexiones); por eso todo es CREATE ... IF NOT EXISTS. Mover a migraciones Rust si alguna deja de ser idempotente.
export async function migrate(db: Db, migrations: Migration[]): Promise<number> {
  await db.execute(
    "CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime('now')))",
  );
  const done = new Set((await db.select<{ version: number }>("SELECT version FROM _migrations")).map((r) => r.version));
  let applied = 0;
  for (const m of [...migrations].sort((a, b) => a.version - b.version)) {
    if (done.has(m.version)) continue;
    for (const sql of m.statements) await db.execute(sql);
    await db.execute("INSERT INTO _migrations (version, name) VALUES (?, ?)", [m.version, m.name]);
    applied++;
  }
  return applied;
}
