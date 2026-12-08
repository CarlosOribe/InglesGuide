import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { activateTemplate, createTemplate, entriesFor, materializeDay, setCompleted } from "../routine/routineRepo";
import { useNav } from "../nav/navStore";
import { useTimer } from "../timer/timerStore";
import { TodayView } from "./TodayView";
import { openAnki } from "../lib/tauriCommands";

vi.mock("../lib/tauriCommands", async (orig) => ({ ...(await orig<object>()), openAnki: vi.fn(async () => {}), coverArt: vi.fn(async () => null) }));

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

test("otro día de la semana se elige y se marca igual que hoy, y se vuelve a hoy", async () => {
  render(<TodayView />);
  await screen.findAllByRole("checkbox");
  await userEvent.click(screen.getByRole("button", { name: "Mar" }));
  expect(await screen.findByRole("heading", { name: "Martes" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("8 de diciembre");
  await userEvent.click(screen.getByRole("checkbox", { name: "Martes" }));
  await waitFor(async () => expect((await entriesFor(db, "2026-12-08"))[0]).toMatchObject({ title: "Martes", completed: 1 }));
  await userEvent.click(screen.getByRole("button", { name: "Volver a hoy" }));
  expect(await screen.findAllByRole("checkbox")).toHaveLength(2);
});

test("un día que pasó se ve como se guardó, sin agregarle tareas", async () => {
  vi.setSystemTime(new Date(2026, 11, 8, 9, 0)); // martes; el lunes queda atrás
  await materializeDay(db, LUNES);
  const lunes = await entriesFor(db, LUNES);
  await setCompleted(db, lunes[0].id, true);
  const { saveTemplate, listTemplates } = await import("../routine/routineRepo");
  const [t] = await listTemplates(db);
  await saveTemplate(db, t.id, "## Lun\n- [ ] 07:00 Otra cosa\n## Mar\n- [ ] Martes", "2026-12-08");
  render(<TodayView />);
  await screen.findByRole("heading", { name: "Martes" });
  await userEvent.click(screen.getByRole("button", { name: "Lun" }));
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("7 de diciembre");
  expect((await entriesFor(db, LUNES)).map((e) => e.title)).toEqual(["Libro", "Diez"]);
});

test("al abrir un día que viene, sus pendientes siguen la rutina actual", async () => {
  render(<TodayView />);
  await screen.findAllByRole("checkbox");
  await userEvent.click(screen.getByRole("button", { name: "Mar" }));
  await screen.findByRole("heading", { name: "Martes" });
  const { saveTemplate, listTemplates } = await import("../routine/routineRepo");
  const [t] = await listTemplates(db);
  await saveTemplate(db, t.id, "## Lun\n- [ ] 10:00 Diez @libre\n## Mar\n- [ ] Nueva del martes", LUNES);
  await userEvent.click(screen.getByRole("button", { name: "Mié" }));
  await userEvent.click(screen.getByRole("button", { name: "Mar" }));
  expect(await screen.findByRole("heading", { name: "Nueva del martes" })).toBeInTheDocument();
  expect((await entriesFor(db, "2026-12-08")).map((e) => e.title)).toEqual(["Nueva del martes"]);
});

test("empezar una tarea con pdf arranca el cronómetro y abre el lector", async () => {
  render(<TodayView />);
  const li = (await screen.findByRole("checkbox", { name: /Libro/ })).closest("li")!;
  await userEvent.click(li.querySelector("button")!);
  await waitFor(() => expect(useNav.getState().view).toEqual({ name: "pdf", mediaId: 12, page: 29 }));
  expect(useTimer.getState()).toMatchObject({ activity: "pdf" });
});

test("una tarea de Anki arranca el cronómetro y abre Anki en el mazo, sin salir de Hoy", async () => {
  await activateTemplate(db, await createTemplate(db, "Anki", '## Lun\n- [ ] Vocabulario @anki:"4000 Essential English Words v2::Book 1"'), LUNES);
  render(<TodayView />);
  const li = (await screen.findByRole("checkbox", { name: /Vocabulario/ })).closest("li")!;
  await userEvent.click(li.querySelector("button")!);
  await waitFor(() => expect(openAnki).toHaveBeenCalledWith("4000 Essential English Words v2::Book 1"));
  expect(useTimer.getState()).toMatchObject({ activity: "anki" });
  expect(useNav.getState().view).toEqual({ name: "today" });
});

test("si Anki no está instalado lo avisa", async () => {
  vi.mocked(openAnki).mockRejectedValueOnce("anki-no-instalado");
  await activateTemplate(db, await createTemplate(db, "Anki", "## Lun\n- [ ] Vocabulario @anki:Predeterminado"), LUNES);
  render(<TodayView />);
  const li = (await screen.findByRole("checkbox", { name: /Vocabulario/ })).closest("li")!;
  await userEvent.click(li.querySelector("button")!);
  expect(await screen.findByText("No encuentro Anki en este equipo.")).toBeInTheDocument();
});

test("la racha se ve en Hoy, se actualiza al completar el día y lleva a Progreso", async () => {
  render(<TodayView />);
  const streak = await screen.findByRole("button", { name: /Racha: 0 días/ });
  await userEvent.click(await screen.findByRole("checkbox", { name: /Libro/ }));
  await userEvent.click(await screen.findByRole("checkbox", { name: /Diez/ }));
  await waitFor(() => expect(streak.textContent).toMatch(/Racha: 1 día\b/));
  await userEvent.click(streak);
  expect(useNav.getState().view).toEqual({ name: "progress" });
});

test("al entrar el libro ya está abierto; al sacar otro del estante, ese se abre con su tapa", async () => {
  const { container } = render(<TodayView />);
  await screen.findByRole("heading", { name: "Libro" });
  expect(container.querySelector(".cover-lid")).toBeNull();
  expect(container.querySelector(".cover")!.className).not.toContain("is-opening");

  await userEvent.click(screen.getByRole("button", { name: "Ver Diez" }));
  const cover = (await screen.findByRole("heading", { name: "Diez" })).closest("article")!;
  expect(cover.className).toContain("is-opening");
  expect(cover.querySelector(".cover-lid")).toHaveTextContent("Diez");
  expect(cover.querySelector(".cover-lid")).toHaveAttribute("aria-hidden", "true");
});

test("con el diseño Tablero de salidas, Hoy es un tablero y la tarea abierta, una tarjeta de embarque", async () => {
  const { useAppearance } = await import("../settings/appearance");
  useAppearance.setState({ design: "salidas" });
  try {
    render(<TodayView />);
    const board = await screen.findByRole("list", { name: "Tareas de hoy" });
    expect([...board.querySelectorAll(".flight-title")].map((t) => t.textContent)).toEqual(["Libro", "Diez"]);
    expect(within(board).getByText("Embarcando")).toBeInTheDocument();
    expect(within(board).getByText("A horario")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Libro" }).closest("article")).toHaveClass("pass");
    await userEvent.click(screen.getByRole("checkbox", { name: /Diez/ }));
    await waitFor(async () => expect((await entriesFor(db, LUNES)).find((e) => e.title === "Diez")!.completed).toBe(1));
    // Hecha sube arriba del tablero.
    await waitFor(() => expect([...board.querySelectorAll(".flight-title")].map((t) => t.textContent)).toEqual(["Diez", "Libro"]));
  } finally {
    useAppearance.setState({ design: "clasico" });
  }
});

test("con el diseño Curso en casete, Hoy es una carátula con lado A y lado B", async () => {
  const { useAppearance } = await import("../settings/appearance");
  useAppearance.setState({ design: "casete" });
  try {
    render(<TodayView />);
    const sideA = await screen.findByRole("region", { name: /lado A/ });
    expect(within(sideA).getByRole("heading", { name: "Libro" })).toBeInTheDocument(); // la abierta
    expect(within(sideA).getByText("Diez")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /lado B/ })).toHaveTextContent("Nada a la tarde.");
    await userEvent.click(screen.getByRole("button", { name: /Diez/ }));
    expect(await within(sideA).findByRole("heading", { name: "Diez" })).toBeInTheDocument();
  } finally {
    useAppearance.setState({ design: "clasico" });
  }
});

test("con el diseño El fichero, Hoy son fichas y la elegida es la ficha Ahora", async () => {
  const { useAppearance } = await import("../settings/appearance");
  useAppearance.setState({ design: "fichero" });
  try {
    render(<TodayView />);
    const now = await screen.findByRole("region", { name: /Ahora/ });
    expect(within(now).getByRole("heading", { name: "Libro" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Tareas de hoy" });
    expect(within(list).getByText("Diez")).toBeInTheDocument();
    await userEvent.click(within(list).getByRole("button", { name: /Diez/ }));
    expect(await within(screen.getByRole("region", { name: /Ahora/ })).findByRole("heading", { name: "Diez" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /Diez/ }));
    await waitFor(async () => expect((await entriesFor(db, LUNES)).find((e) => e.title === "Diez")!.completed).toBe(1));
    // Otro día se marca igual.
    await userEvent.click(screen.getByRole("button", { name: "Mar" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Martes" }));
    await waitFor(async () => expect((await entriesFor(db, "2026-12-08"))[0]).toMatchObject({ title: "Martes", completed: 1 }));
  } finally {
    useAppearance.setState({ design: "clasico" });
  }
});

test("con la Pizarra, Hoy se escribe en la pizarra con la fecha en inglés", async () => {
  const { useAppearance } = await import("../settings/appearance");
  useAppearance.setState({ design: "pizarra" });
  try {
    render(<TodayView />);
    const list = await screen.findByRole("list", { name: "Tareas de hoy" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Monday, 7th December");
    expect(within(list).getByRole("heading", { name: "Libro" })).toBeInTheDocument();
    await userEvent.click(within(list).getByRole("button", { name: /Diez/ }));
    expect(await within(list).findByRole("heading", { name: "Diez" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /Diez/ }));
    await waitFor(async () => expect((await entriesFor(db, LUNES)).find((e) => e.title === "Diez")!.completed).toBe(1));
    await userEvent.click(screen.getByRole("button", { name: "Mar" }));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tuesday, 8th December"));
  } finally {
    useAppearance.setState({ design: "clasico" });
  }
});
