import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { createTemplate, entriesFor } from "../routine/routineRepo";
import { useNav } from "../nav/navStore";
import { useTimer } from "../timer/timerStore";
import { TodayView } from "./TodayView";

const LUNES = "2026-12-07";
let db: Db;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
  db = await openMemoryDb();
  setDb(db);
  await createTemplate(db, "Principal", "## Lun\n- [ ] 10:00 Diez @libre\n- [ ] 08:00 Libro @pdf:12#p29\n## Mar\n- [ ] Martes");
  useNav.setState({ view: { name: "today" } });
});
afterEach(async () => {
  cleanup();
  await useTimer.getState().stop();
  vi.useRealTimers();
});

test("muestra las tareas de hoy ordenadas por hora", async () => {
  render(<TodayView />);
  const items = await screen.findAllByRole("checkbox");
  expect(items.map((c) => c.closest("li")!.textContent)).toEqual([expect.stringContaining("Libro"), expect.stringContaining("Diez")]);
});

test("marcar una tarea la guarda", async () => {
  render(<TodayView />);
  await userEvent.click(await screen.findByRole("checkbox", { name: /Libro/ }));
  await waitFor(async () => expect((await entriesFor(db, LUNES)).find((e) => e.title === "Libro")!.completed).toBe(1));
});

test("agregar tarea rápida", async () => {
  render(<TodayView />);
  await userEvent.type(await screen.findByLabelText("Tarea rápida"), "Repasar verbos");
  await userEvent.click(screen.getByRole("button", { name: "Agregar" }));
  expect(await screen.findByRole("checkbox", { name: /Repasar verbos/ })).toBeInTheDocument();
  expect((await entriesFor(db, LUNES)).find((e) => e.title === "Repasar verbos")!.source).toBe("quick");
});

test("ver otro día y volver a hoy", async () => {
  render(<TodayView />);
  await screen.findAllByRole("checkbox");
  await userEvent.click(screen.getByRole("button", { name: "Mar" }));
  expect(await screen.findByText("Martes")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Volver a hoy" }));
  expect(await screen.findAllByRole("checkbox")).toHaveLength(2);
});

test("empezar una tarea con pdf arranca el cronómetro y abre el lector", async () => {
  render(<TodayView />);
  const li = (await screen.findByRole("checkbox", { name: /Libro/ })).closest("li")!;
  await userEvent.click(li.querySelector("button")!);
  await waitFor(() => expect(useNav.getState().view).toEqual({ name: "pdf", mediaId: 12, page: 29 }));
  expect(useTimer.getState()).toMatchObject({ activity: "pdf" });
});
