import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, listMedia, removeFolder } from "../library/libraryRepo";
import { useNav } from "../nav/navStore";
import { getNote, noteKeyFor, saveNote } from "./notesRepo";
import { flushAllNotes } from "./pendingSaves";
import { NotebookView } from "./NotebookView";

let db: Db;
let pdf: number;
let audio: number;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  useNav.setState({ view: { name: "notebook" }, prev: null });
  await importScan(db, [
    { path: "/l/Grammar.pdf", folder: "/l", name: "Grammar.pdf", kind: "pdf" },
    { path: "/p/ep4.mp3", folder: "/p", name: "ep4.mp3", kind: "audio_local" },
  ]);
  const media = await listMedia(db);
  pdf = media.find((m) => m.title === "Grammar")!.id;
  audio = media.find((m) => m.title === "ep4")!.id;
});
afterEach(cleanup);

const items = () => within(screen.getByRole("list", { name: "Notas" })).getAllByRole("button").map((b) => b.querySelector(".nb-title")!.textContent);
const editor = () => screen.getByRole("textbox", { name: "Nota" }) as HTMLTextAreaElement;

test("lista General primero y luego los recursos por fecha, con su color", async () => {
  await saveNote(db, noteKeyFor(pdf), "unit 14");
  await saveNote(db, noteKeyFor(audio), "[01:00] idea");
  await db.execute("UPDATE study_notes SET updated_at = '2026-01-01' WHERE key = ?", [noteKeyFor(pdf)]);
  render(<NotebookView />);
  await waitFor(() => expect(items()).toEqual(["General", "ep4", "Grammar"]));
  const ep4 = screen.getByRole("button", { name: /ep4/ });
  expect(ep4.closest(".tone-audio")).not.toBeNull();
});

test("buscar filtra la lista", async () => {
  await saveNote(db, noteKeyFor(pdf), "present perfect");
  await saveNote(db, noteKeyFor(audio), "come up with");
  render(<NotebookView />);
  await waitFor(() => expect(items()).toHaveLength(3));
  fireEvent.change(screen.getByRole("searchbox", { name: "Buscar en las notas" }), { target: { value: "come up" } });
  await waitFor(() => expect(items()).toEqual(["ep4"]));
});

test("editar guarda", async () => {
  render(<NotebookView />);
  await screen.findByText("Notas · General");
  fireEvent.change(editor(), { target: { value: "phrasal verbs" } });
  await flushAllNotes();
  expect(await getNote(db, "general")).toBe("phrasal verbs");
});

test("Ctrl+clic en una marca abre el recurso en ese punto", async () => {
  await saveNote(db, noteKeyFor(pdf), "[p. 12] ejercicios");
  await saveNote(db, noteKeyFor(audio), "[01:00] idea");
  render(<NotebookView />);
  fireEvent.click(await screen.findByRole("button", { name: /Grammar/ }));
  await waitFor(() => expect(editor()).toHaveValue("[p. 12] ejercicios"));
  editor().setSelectionRange(2, 2);
  fireEvent.click(editor(), { ctrlKey: true });
  await waitFor(() => expect(useNav.getState().view).toEqual({ name: "pdf", mediaId: pdf, page: 12 }));

  useNav.setState({ view: { name: "notebook" } });
  fireEvent.click(screen.getByRole("button", { name: /ep4/ }));
  await waitFor(() => expect(editor()).toHaveValue("[01:00] idea"));
  editor().setSelectionRange(2, 2);
  fireEvent.click(editor(), { ctrlKey: true });
  await waitFor(() => expect(useNav.getState().view).toEqual({ name: "player", mediaId: audio, at: 60 }));
});

test("recurso quitado: se ve y se edita, pero no se abre", async () => {
  await saveNote(db, noteKeyFor(audio), "[01:00] idea");
  await removeFolder(db, "/p");
  render(<NotebookView />);
  fireEvent.click(await screen.findByRole("button", { name: /ep4/ }));
  expect(await screen.findAllByText("Quitado de la biblioteca")).not.toHaveLength(0);
  expect(screen.getByRole("button", { name: "Abrir recurso" })).toBeDisabled();
  await waitFor(() => expect(editor()).toHaveValue("[01:00] idea"));
  editor().setSelectionRange(2, 2);
  fireEvent.click(editor(), { ctrlKey: true });
  await new Promise((r) => setTimeout(r, 30));
  expect(useNav.getState().view).toMatchObject({ name: "notebook" });
});

test("estado vacío", async () => {
  render(<NotebookView />);
  expect(await screen.findByText("Todavía no tomaste notas. Abre un PDF o un episodio y pulsa Notas.")).toBeInTheDocument();
});

test("el editor no desaparece si la nota deja de coincidir con la búsqueda", async () => {
  await saveNote(db, noteKeyFor(pdf), "phrasal verbs");
  render(<NotebookView />);
  fireEvent.change(await screen.findByRole("searchbox", { name: "Buscar en las notas" }), { target: { value: "phrasal" } });
  fireEvent.click(await screen.findByRole("button", { name: /Grammar/ }));
  await waitFor(() => expect(editor()).toHaveValue("phrasal verbs"));
  fireEvent.change(editor(), { target: { value: "otra cosa" } });
  await flushAllNotes();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.getByRole("textbox", { name: "Nota" })).toHaveValue("otra cosa");
});

test("Volver desde una marca regresa a la misma nota", async () => {
  await saveNote(db, noteKeyFor(pdf), "[p. 12] ejercicios");
  render(<NotebookView />);
  fireEvent.click(await screen.findByRole("button", { name: /Grammar/ }));
  await waitFor(() => expect(editor()).toHaveValue("[p. 12] ejercicios"));
  editor().setSelectionRange(2, 2);
  fireEvent.click(editor(), { ctrlKey: true });
  await waitFor(() => expect(useNav.getState().view).toMatchObject({ name: "pdf" }));
  expect(useNav.getState().prev).toEqual({ name: "notebook", key: noteKeyFor(pdf) });
});
