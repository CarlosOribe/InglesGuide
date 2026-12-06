import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { activateTemplate, createTemplate, entriesFor, materializeDay, setCompleted } from "../routine/routineRepo";
import { recordSession } from "../timer/sessionsRepo";
import { getThreshold } from "./progressRepo";
import { ProgressView } from "./ProgressView";

const TODAY = "2026-12-09"; // miércoles
let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  const id = await createTemplate(db, "R", "## Lun–Sáb\n- [ ] Leer\n- [ ] Escuchar");
  await activateTemplate(db, id, "2026-12-07");
  for (const [date, n] of [["2026-12-07", 2], ["2026-12-08", 1], ["2026-12-09", 2]] as const) {
    await materializeDay(db, date);
    for (const e of (await entriesFor(db, date)).slice(0, n)) await setCompleted(db, e.id, true);
  }
  await recordSession(db, { entryId: null, activity: "pdf", startedAt: "2026-12-08T10:00:00", seconds: 1500 });
  await recordSession(db, { entryId: null, activity: "audio", startedAt: "2026-12-01T10:00:00", seconds: 600 });
});
afterEach(cleanup);

const stat = (label: string) => screen.getByText(label).closest(".stat")!.querySelector(".stat-value")!.textContent;

test("muestra la racha, el récord y los días cumplidos según el umbral", async () => {
  render(<ProgressView today={TODAY} />);
  await waitFor(() => expect(stat("Racha actual")).toBe("1 día"));
  expect(stat("Récord")).toBe("1 día");
  expect(stat("Días cumplidos")).toBe("2 de 84");
});

test("cambiar el umbral recalcula y se recuerda", async () => {
  render(<ProgressView today={TODAY} />);
  await waitFor(() => expect(stat("Racha actual")).toBe("1 día"));
  fireEvent.click(screen.getByRole("radio", { name: "50 %" }));
  await waitFor(() => expect(stat("Racha actual")).toBe("3 días"));
  expect(await getThreshold(db)).toBe(0.5);
});

test("el mapa tiene 84 días con su detalle, y una leyenda", async () => {
  render(<ProgressView today={TODAY} />);
  const map = await screen.findByRole("list", { name: /Últimas 12 semanas/ });
  await waitFor(() => expect(within(map).getAllByRole("listitem")).toHaveLength(84));
  expect(within(map).getByLabelText("Martes 8 de diciembre: 1 de 2 tareas")).toBeTruthy();
  expect(within(map).getByLabelText("Domingo 13 de diciembre: todavía no llega")).toBeTruthy();
  expect(within(map).getByLabelText("Domingo 6 de diciembre: antes de empezar")).toBeTruthy();
  expect(screen.getByText("Descanso")).toBeTruthy();
});

test("el tiempo de la semana, y las semanas anteriores con la flecha", async () => {
  render(<ProgressView today={TODAY} />);
  const time = await screen.findByRole("region", { name: /Tiempo/ });
  const row = (label: string) => within(time).getByText(label).closest("li")!.textContent;
  await waitFor(() => expect(row("PDF")).toBe("PDF25 min"));
  expect(within(time).getByText("Semana del 7 de diciembre")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Semana siguiente" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
  await waitFor(() => expect(within(time).getByText("Semana del 30 de noviembre")).toBeTruthy());
  expect(row("Audio")).toBe("Audio10 min");
});
