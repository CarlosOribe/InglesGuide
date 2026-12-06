import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { annotatedPages, createAnnotation, deleteAnnotation, listAnnotations, restoreAnnotation, updateAnnotation } from "./annotationsRepo";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
});

const text = (page: number, t = "x") => ({ media_id: 1, page, kind: "text" as const, rects: [[0.1, 0.2, 0.3, 0.02]] as [number, number, number, number][], text: t, color: "ink" as const });

test("lista por página con rects ya parseados", async () => {
  await createAnnotation(db, text(1));
  await createAnnotation(db, { ...text(1), kind: "highlight", text: null, color: "yellow" });
  await createAnnotation(db, text(2));
  const p1 = await listAnnotations(db, 1, 1);
  expect(p1).toHaveLength(2);
  expect(p1[0]).toMatchObject({ media_id: 1, page: 1, rects: [[0.1, 0.2, 0.3, 0.02]], text: "x", color: "ink" });
});

test("updateAnnotation cambia texto y rects", async () => {
  const a = await createAnnotation(db, text(1));
  await updateAnnotation(db, a.id, { text: "has been raining", rects: [[0.5, 0.5, 0.2, 0.02]] });
  expect((await listAnnotations(db, 1, 1))[0]).toMatchObject({ id: a.id, text: "has been raining", rects: [[0.5, 0.5, 0.2, 0.02]] });
});

test("borrar y restaurar conserva el id", async () => {
  const a = await createAnnotation(db, text(1));
  await deleteAnnotation(db, a.id);
  expect(await listAnnotations(db, 1, 1)).toEqual([]);
  await restoreAnnotation(db, a);
  expect(await listAnnotations(db, 1, 1)).toEqual([a]);
});

test("annotatedPages devuelve las páginas ordenadas", async () => {
  await createAnnotation(db, text(2));
  await createAnnotation(db, text(1));
  await createAnnotation(db, text(2));
  expect(await annotatedPages(db, 1)).toEqual([1, 2]);
});
