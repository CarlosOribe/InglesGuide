import type { Db } from "./db";

/** Una sentencia, o una que se salta si `skipIf` devuelve filas (para ALTER TABLE, que no admite IF NOT EXISTS). */
export type Statement = string | { sql: string; skipIf: string };

export interface Migration {
  version: number;
  name: string;
  statements: Statement[];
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
    for (const st of m.statements) {
      if (typeof st === "string") await db.execute(st);
      else if ((await db.select(st.skipIf)).length === 0) await db.execute(st.sql);
    }
    await db.execute("INSERT INTO _migrations (version, name) VALUES (?, ?)", [m.version, m.name]);
    applied++;
  }
  return applied;
}
