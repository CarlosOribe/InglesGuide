import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { subsCancel, subsGenerate, subsModelReady } from "../lib/tauriCommands";
import { AutoSubs } from "./AutoSubs";
import { handleDone, handleError, handleProgress, useAutoSubs } from "./autoSubs";

vi.mock("../lib/tauriCommands", async (orig) => ({
  ...(await orig<object>()),
  subsModelReady: vi.fn(async () => false),
  subsGenerate: vi.fn(async () => {}),
  subsCancel: vi.fn(async () => {}),
}));

const PISTA = "/musica/Cd3/02 Track 2.mp3";
beforeEach(() => useAutoSubs.setState({ job: null, error: null, finished: 0 }));
afterEach(cleanup);

test("genera, muestra el avance y al terminar avisa al reproductor", async () => {
  render(<AutoSubs path={PISTA} />);
  expect(await screen.findByText(/La primera vez baja el modelo de voz/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Generar subtítulos" }));
  expect(subsGenerate).toHaveBeenCalledWith(PISTA);

  act(() => handleProgress({ path: PISTA, phase: "texto", percent: 42 }));
  expect(screen.getByRole("status")).toHaveTextContent("Escribiendo los subtítulos… 42%");
  act(() => handleProgress({ path: "/otro.mp3", phase: "texto", percent: 99 }));
  expect(screen.getByRole("status")).toHaveTextContent("42%");

  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(subsCancel).toHaveBeenCalled();
  act(() => handleDone());
  expect(useAutoSubs.getState()).toMatchObject({ job: null, finished: 1 });
  expect(vi.mocked(subsModelReady).mock.calls.length).toBeGreaterThan(1);
});

test("explica qué instalar si falta whisper; cancelar no muestra error", async () => {
  render(<AutoSubs path={PISTA} />);
  act(() => handleError({ path: PISTA, message: "whisper-no-instalado" }));
  expect(screen.getByRole("alert")).toHaveTextContent("sudo pacman -S whisper-cpp");
  act(() => handleError({ path: PISTA, message: "cancelado" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("con otro archivo en curso, no deja empezar uno nuevo", () => {
  useAutoSubs.setState({ job: { path: "/otro.mp3", phase: "texto", percent: 10 } });
  render(<AutoSubs path={PISTA} />);
  expect(screen.getByRole("button", { name: "Generar subtítulos" })).toBeDisabled();
  expect(screen.getByText(/los de otro archivo/)).toBeInTheDocument();
});
