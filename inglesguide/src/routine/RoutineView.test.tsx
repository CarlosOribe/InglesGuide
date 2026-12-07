import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan } from "../library/libraryRepo";
import { listTemplates } from "./routineRepo";
import { RoutineView } from "./RoutineView";
import { ankiDecks } from "../lib/tauriCommands";

vi.mock("../lib/tauriCommands", async (orig) => ({ ...(await orig<object>()), ankiDecks: vi.fn(async () => [] as string[]) }));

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
  expect(editor.value).toBe('Leer @seccion:pdfs:"Gramática" ');
});

test("autocompletado por nombre sigue mientras se escribe un nombre con espacios", async () => {
  await importScan(db, [{ path: "/l/Gimnasia Gramatical.pdf", folder: "/l", name: "Gimnasia Gramatical.pdf", kind: "pdf" }]);
  render(<RoutineView />);
  const editor = await screen.findByLabelText<HTMLTextAreaElement>("Rutina (Markdown)");
  await userEvent.type(editor, 'Leer @seccion:pdfs:"gimnasia gra');
  await userEvent.click(await screen.findByRole("option", { name: /Gimnasia Gramatical/ }));
  expect(editor.value).toBe('Leer @seccion:pdfs:"Gimnasia Gramatical" ');
});

test("al salir de la vista se guardan los cambios sin guardar", async () => {
  const { unmount } = render(<RoutineView />);
  const editor = await screen.findByLabelText("Rutina (Markdown)");
  fireEvent.change(editor, { target: { value: "## Lun\n- [ ] Sin guardar" } });
  unmount();
  await waitFor(async () => expect((await listTemplates(db))[0].markdown).toBe("## Lun\n- [ ] Sin guardar"));
});

test("cambiar de perfil guarda antes el texto del perfil actual", async () => {
  render(<RoutineView />);
  await screen.findByRole("option", { name: "Rutina Principal" });
  await userEvent.type(screen.getByLabelText("Nombre del nuevo perfil"), "B");
  await userEvent.click(screen.getByRole("button", { name: "Crear perfil" }));
  await waitFor(() => expect(screen.getByLabelText<HTMLSelectElement>("Perfil").selectedOptions[0].textContent).toBe("B"));
  fireEvent.change(screen.getByLabelText("Rutina (Markdown)"), { target: { value: "## Mar\n- [ ] De B" } });
  await userEvent.selectOptions(screen.getByLabelText("Perfil"), "Rutina Principal");
  await waitFor(async () => expect((await listTemplates(db)).find((t) => t.name === "B")!.markdown).toBe("## Mar\n- [ ] De B"));
});

test("Enter en una tarea sigue la lista", async () => {
  render(<RoutineView />);
  const editor = (await screen.findByLabelText("Rutina (Markdown)")) as HTMLTextAreaElement;
  fireEvent.change(editor, { target: { value: "## Lun\n- [ ] leer" } });
  editor.setSelectionRange(17, 17);
  fireEvent.keyDown(editor, { key: "Enter" });
  expect(editor).toHaveValue("## Lun\n- [ ] leer\n- [ ] ");
  expect(editor.selectionStart).toBe(24);
  fireEvent.keyDown(editor, { key: "Enter" });
  expect(editor).toHaveValue("## Lun\n- [ ] leer\n");
});

test("los mazos se piden al escribir @: si Anki se abre después, aparecen", async () => {
  vi.mocked(ankiDecks).mockResolvedValue([]);
  render(<RoutineView />);
  const editor = await screen.findByLabelText<HTMLTextAreaElement>("Rutina (Markdown)");
  await userEvent.type(editor, "Repaso @ank");
  expect(await screen.findByText("Abre Anki para ver tus mazos aquí.")).toBeInTheDocument();
  vi.mocked(ankiDecks).mockResolvedValue(["4000 Essential English Words v2::Book 1"]);
  await userEvent.type(editor, "i");
  await userEvent.click(await screen.findByRole("option", { name: /Book 1/ }));
  expect(editor.value).toBe('Repaso @anki:"4000 Essential English Words v2::Book 1" ');
});
