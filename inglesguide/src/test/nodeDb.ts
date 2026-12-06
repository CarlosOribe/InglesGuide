import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { PRAGMAS, type Db } from "../db/db";
import { migrate } from "../db/migrate";
import { MIGRATIONS } from "../db/schema";

export function nodeDb(raw: DatabaseSync): Db {
  return {
    async select<T>(sql: string, params: unknown[] = []) {
      return raw.prepare(sql).all(...(params as SQLInputValue[])) as T[];
    },
    async execute(sql: string, params: unknown[] = []) {
      const r = raw.prepare(sql).run(...(params as SQLInputValue[]));
      return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) };
    },
  };
}

export async function openMemoryDb(): Promise<Db> {
  const db = nodeDb(new DatabaseSync(":memory:"));
  for (const p of PRAGMAS) await db.execute(p);
  await migrate(db, MIGRATIONS);
  return db;
}
