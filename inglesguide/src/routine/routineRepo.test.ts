import { beforeEach, describe, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import {
  activateTemplate, addQuickTask, blocksForDay, createTemplate, entriesFor, weekPlan, listTemplates,
  materializeDay, saveTemplate, setCompleted,
} from "./routineRepo";

const LUNES = "2026-12-07";
const DOMINGO = "2026-12-06";
let db: Db;

beforeEach(async () => {
  db = await openMemoryDb();
});

async function activeWith(name: string, md: string) {
  const id = await createTemplate(db, name, md);
  await activateTemplate(db, id, LUNES);
  return id;
}

describe("routineRepo", () => {
  test("la primera plantilla creada queda activa", async () => {
    await createTemplate(db, "Rutina Principal");
    expect((await listTemplates(db))[0].is_active).toBe(1);
  });

  test("materializeDay es idempotente", async () => {
    await activeWith("A", "## Lun\n- [ ] 09:00 Uno\n- [ ] Dos");
    await materializeDay(db, LUNES);
    await materializeDay(db, LUNES);
    expect((await entriesFor(db, LUNES)).map((e) => e.title)).toEqual(["Uno", "Dos"]);
  });

  test("no resetea completadas", async () => {
    await activeWith("A", "## Lun\n- [ ] Uno");
    const [e] = await entriesFor(db, LUNES);
    await setCompleted(db, e.id, true);
    await materializeDay(db, LUNES);
    expect((await entriesFor(db, LUNES))[0].completed).toBe(1);
  });

  test("cambio de perfil conserva completadas y rápidas", async () => {
    await activeWith("A", "## Lun\n- [ ] A1\n- [ ] A2");
    const b = await createTemplate(db, "B", "## Lun\n- [ ] B1");
    const [a1] = await entriesFor(db, LUNES);
    await setCompleted(db, a1.id, true);
    await addQuickTask(db, LUNES, "Rápida");
    await activateTemplate(db, b, LUNES);
    expect((await entriesFor(db, LUNES)).map((e) => e.title).sort()).toEqual(["A1", "B1", "Rápida"]);
  });

  test("editar la plantilla activa no duplica ni resetea", async () => {
    const id = await activeWith("A", "## Lun\n- [ ] Gramática @pdf:1#last");
    const [g] = await entriesFor(db, LUNES);
    await setCompleted(db, g.id, true);
    const res = await saveTemplate(db, id, "## Lun\n- [ ] Nueva\n- [ ] Gramática @pdf:1#last", LUNES);
    expect(res.errors).toEqual([]);
    const entries = await entriesFor(db, LUNES);
    expect(entries.filter((e) => e.title === "Gramática")).toEqual([expect.objectContaining({ completed: 1 })]);
    expect(entries.find((e) => e.title === "Nueva")!.completed).toBe(0);
  });

  test("editar la plantilla conserva el tiempo de pendientes vigentes", async () => {
    const id = await activeWith("A", "## Lun\n- [ ] Uno\n- [ ] Dos");
    const [uno] = await entriesFor(db, LUNES);
    await db.execute("UPDATE daily_entries SET seconds_spent = 300 WHERE id = ?", [uno.id]);
    await saveTemplate(db, id, "## Lun\n- [ ] Uno", LUNES);
    expect(await entriesFor(db, LUNES)).toEqual([expect.objectContaining({ id: uno.id, seconds_spent: 300 })]);
  });

  test("guardar con errores no borra tareas de hoy", async () => {
    const id = await activeWith("A", "## Lun\n- [ ] Uno");
    const [uno] = await entriesFor(db, LUNES);
    await db.execute("UPDATE daily_entries SET seconds_spent = 300 WHERE id = ?", [uno.id]);
    const res = await saveTemplate(db, id, "## Lnu\n- [ ] Uno\n## Lun\n- [ ] Dos", LUNES);
    expect(res.errors).not.toEqual([]);
    const entries = await entriesFor(db, LUNES);
    expect(entries.find((e) => e.id === uno.id)).toMatchObject({ seconds_spent: 300 });
    expect(entries.map((e) => e.title)).toContain("Dos");
  });

  test("guardar una plantilla inactiva no toca el día", async () => {
    await activeWith("A", "## Lun\n- [ ] A1");
    const b = await createTemplate(db, "B");
    await saveTemplate(db, b, "## Lun\n- [ ] B1", LUNES);
    expect((await entriesFor(db, LUNES)).map((e) => e.title)).toEqual(["A1"]);
  });

  test("solo una plantilla activa", async () => {
    const a = await activeWith("A", "");
    const b = await createTemplate(db, "B");
    await activateTemplate(db, b, LUNES);
    const ts = await listTemplates(db);
    expect(ts.find((t) => t.id === a)!.is_active).toBe(0);
    expect(ts.find((t) => t.id === b)!.is_active).toBe(1);
  });

  test("domingo usa los bloques de Dom", async () => {
    await activeWith("A", "## Lun\n- [ ] Lunes\n## Dom\n- [ ] Domingo");
    await materializeDay(db, DOMINGO);
    expect((await entriesFor(db, DOMINGO)).map((e) => e.title)).toEqual(["Domingo"]);
  });

  test("enlaces se copian a la entrada", async () => {
    await activeWith("A", "## Lun\n- [ ] Libro @pdf:12#p29");
    expect((await entriesFor(db, LUNES))[0]).toMatchObject({ link_kind: "pdf", link_target: "12", link_anchor: "p29", source: "routine" });
  });

  test("entriesFor ordena por hora con las sin hora al final", async () => {
    await activeWith("A", "## Lun\n- [ ] Sin hora\n- [ ] 10:00 Diez\n- [ ] 08:00 Ocho");
    expect((await entriesFor(db, LUNES)).map((e) => e.title)).toEqual(["Ocho", "Diez", "Sin hora"]);
  });

  test("blocksForDay no crea entradas", async () => {
    await activeWith("A", "## Mar\n- [ ] Martes");
    expect((await blocksForDay(db, 1)).map((b) => b.title)).toEqual(["Martes"]);
    expect(await entriesFor(db, "2026-12-08")).toEqual([]);
  });

  test("tarea rápida con enlace", async () => {
    const id = await addQuickTask(db, LUNES, "Ver capítulo", { kind: "video", target: "4", anchor: null });
    expect((await entriesFor(db, LUNES)).find((e) => e.id === id)).toMatchObject({ source: "quick", link_kind: "video", link_target: "4" });
  });

  test("weekPlan usa lo guardado y, en días sin abrir, lo que prevé la rutina", async () => {
    await activeWith("A", "## Lun\n- [ ] A\n- [ ] B\n## Mar\n- [ ] C @libre");
    const [a] = await entriesFor(db, LUNES);
    await setCompleted(db, a.id, true);
    const [lun, mar, mie] = await weekPlan(db, [LUNES, "2026-12-08", "2026-12-09"]);
    expect(lun.map((x) => x.completed)).toEqual([true, false]);
    expect(mar).toEqual([{ link: { kind: "libre", target: null, anchor: null }, completed: false }]);
    expect(mie).toEqual([]);
  });
});
