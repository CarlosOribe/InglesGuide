import Database from "@tauri-apps/plugin-sql";
import { PRAGMAS, type Db } from "./db";
import { migrate } from "./migrate";
import { MIGRATIONS } from "./schema";

// sqlx (backend de tauri-plugin-sql) ya activa foreign_keys en cada conexión del pool; WAL persiste en el archivo.
export async function openTauriDb(): Promise<Db> {
  const raw = await Database.load("sqlite:inglesguide-v2.db");
  const db: Db = {
    select: (sql, params) => raw.select(sql, params),
    execute: async (sql, params) => {
      const r = await raw.execute(sql, params);
      return { rowsAffected: r.rowsAffected, lastInsertId: r.lastInsertId ?? 0 };
    },
  };
  for (const p of PRAGMAS) await db.execute(p);
  await migrate(db, MIGRATIONS);
  return db;
}
