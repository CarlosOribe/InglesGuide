import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan } from "../library/libraryRepo";
import { listTemplates } from "./routineRepo";
import { RoutineView } from "./RoutineView";

let db: Db;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
  db = await openMemoryDb();
  setDb(db);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("sin perfiles crea 'Rutina Principal'", async () => {
  render(<RoutineView />);
  expect(await screen.findByRole("option", { name: "Rutina Principal" })).toBeInTheDocument();
  expect((await listTemplates(db))[0]).toMatchObject({ name: "Rutina Principal", is_active: 1 });
});

test("guardar muestra errores con su línea y aun así guarda", async () => {
  render(<RoutineView />);
  const editor = await screen.findByLabelText("Rutina (Markdown)");
  fireEvent.change(editor, { target: { value: "## Lun\n- [ ] Algo @foo:1" } });
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText(/Línea 2/)).toBeInTheDocument();
  expect((await listTemplates(db))[0].markdown).toBe("## Lun\n- [ ] Algo @foo:1");
});

test("crear y elegir otro perfil lo activa", async () => {
  render(<RoutineView />);
  await screen.findByRole("option", { name: "Rutina Principal" });
  await userEvent.type(screen.getByLabelText("Nombre del nuevo perfil"), "Semana corta");
  await userEvent.click(screen.getByRole("button", { name: "Crear perfil" }));
  await waitFor(async () => expect((await listTemplates(db)).find((t) => t.name === "Semana corta")?.is_active).toBe(1));
  expect(screen.getByLabelText<HTMLSelectElement>("Perfil").selectedOptions[0].textContent).toBe("Semana corta");
});

test("autocompletado inserta el enlace", async () => {
  await importScan(db, [{ path: "/l/Gramática.pdf", folder: "/l", name: "Gramática.pdf", kind: "pdf" }]);
  render(<RoutineView />);
  const editor = await screen.findByLabelText<HTMLTextAreaElement>("Rutina (Markdown)");
  await userEvent.type(editor, "Leer @gra");
  await userEvent.click(await screen.findByRole("option", { name: /Gramática/ }));
  expect(editor.value).toBe("Leer @pdf:1#last ");
});
