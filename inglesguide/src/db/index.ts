import type { Db } from "./db";

let current: Db | null = null;

export function getDb(): Db {
  if (!current) throw new Error("Base de datos no inicializada");
  return current;
}

export function setDb(db: Db): void {
  current = db;
}
