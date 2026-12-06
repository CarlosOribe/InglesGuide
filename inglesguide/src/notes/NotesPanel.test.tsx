import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { getNote, saveNote } from "./notesRepo";
import { NotesPanel, type StampSource } from "./NotesPanel";
import { flushAllNotes } from "./pendingSaves";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
});
afterEach(cleanup);

const source = (over: Partial<StampSource> = {}): StampSource => ({ now: () => ({ kind: "time", seconds: 194 }), jump: vi.fn(), ...over });
const editor = () => screen.getByRole("textbox", { name: "Nota" }) as HTMLTextAreaElement;
const panel = (key = "media:1", title = "ep4", src = source()) => <NotesPanel resourceKey={key} resourceTitle={title} source={src} onClose={() => {}} />;

test("autoguarda tras 800 ms", async () => {
  render(panel());
  await screen.findByText("Notas · ep4");
  fireEvent.change(editor(), { target: { value: "hola" } });
  expect(await getNote(db, "media:1")).toBe("");
  await waitFor(async () => expect(await getNote(db, "media:1")).toBe("hola"), { timeout: 2000 });
  expect(screen.getByRole("status")).toHaveTextContent("Guardado");
});

test("guarda al desmontar antes del debounce", async () => {
  const { unmount } = render(panel());
  await screen.findByText("Notas · ep4");
  fireEvent.change(editor(), { target: { value: "rápido" } });
  unmount();
  await waitFor(async () => expect(await getNote(db, "media:1")).toBe("rápido"));
});

test("cambiar de recurso guarda la nota saliente", async () => {
  const { rerender } = render(panel("media:4", "ep4"));
  await screen.findByText("Notas · ep4");
  fireEvent.change(editor(), { target: { value: "ep4" } });
  rerender(panel("media:5", "ep5"));
  await screen.findByText("Notas · ep5");
  await waitFor(async () => expect(await getNote(db, "media:4")).toBe("ep4"));
  expect(editor()).toHaveValue("");
});

test("Insertar marca inserta el tiempo actual (botón y Ctrl+M)", async () => {
  render(panel());
  await screen.findByText("Notas · ep4");
  fireEvent.click(screen.getByRole("button", { name: /Insertar marca/ }));
  expect(editor()).toHaveValue("[03:14] ");
  expect(editor()).toHaveFocus();
  fireEvent.change(editor(), { target: { value: "[03:14] come up with" } });
  editor().setSelectionRange(20, 20);
  fireEvent.keyDown(editor(), { key: "m", ctrlKey: true });
  expect(editor()).toHaveValue("[03:14] come up with\n[03:14] ");
});

test("Ctrl+clic en una marca salta; un clic normal no", async () => {
  const src = source();
  render(panel("media:1", "Grammar", src));
  await screen.findByText("Notas · Grammar");
  fireEvent.change(editor(), { target: { value: "[p. 12] ver" } });
  editor().setSelectionRange(2, 2);
  fireEvent.click(editor());
  expect(src.jump).not.toHaveBeenCalled();
  fireEvent.click(editor(), { ctrlKey: true });
  expect(src.jump).toHaveBeenCalledWith({ kind: "page", page: 12 });
});

test("pestaña General: guarda aparte y no admite marcas", async () => {
  render(panel());
  await screen.findByText("Notas · ep4");
  fireEvent.click(screen.getByRole("tab", { name: "General" }));
  const btn = screen.getByRole("button", { name: /Insertar marca/ });
  expect(btn).toBeDisabled();
  expect(btn).toHaveAttribute("title", "Las marcas se guardan en la nota de un recurso");
  await waitFor(() => expect(editor()).not.toHaveAttribute("readonly"));
  fireEvent.change(editor(), { target: { value: "vocabulario" } });
  await flushAllNotes();
  expect(await getNote(db, "general")).toBe("vocabulario");
  expect(await getNote(db, "media:1")).toBe("");
});

test("flushAllNotes guarda lo pendiente", async () => {
  render(panel());
  await screen.findByText("Notas · ep4");
  fireEvent.change(editor(), { target: { value: "pendiente" } });
  await flushAllNotes();
  expect(await getNote(db, "media:1")).toBe("pendiente");
});

test("escribir antes de que cargue la nota no pisa lo guardado", async () => {
  await saveNote(db, "media:5", "notas del ep5");
  const { rerender } = render(panel("media:4", "ep4"));
  await screen.findByText("Notas · ep4");
  rerender(panel("media:5", "ep5"));
  fireEvent.change(editor(), { target: { value: "x" } });
  await waitFor(() => expect(editor()).toHaveValue("notas del ep5"));
  await flushAllNotes();
  expect(await getNote(db, "media:5")).toBe("notas del ep5");
});

test("si guardar falla lo avisa y reintenta", async () => {
  let fail = true;
  setDb({
    select: (sql, params) => db.select(sql, params),
    execute: async (sql, params) => {
      if (fail && /study_notes/.test(sql)) {
        fail = false;
        throw new Error("disco lleno");
      }
      return db.execute(sql, params);
    },
  });
  render(panel());
  await waitFor(() => expect(editor()).not.toHaveAttribute("readonly"));
  fireEvent.change(editor(), { target: { value: "importante" } });
  await flushAllNotes().catch(() => {});
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("No se pudo guardar"));
  await waitFor(async () => expect(await getNote(db, "media:1")).toBe("importante"), { timeout: 5000 });
  expect(screen.getByRole("status")).toHaveTextContent("Guardado");
}, 8000);

test("insertRequest agrega la frase al final si no se tocó la nota, y luego en el cursor", async () => {
  await saveNote(db, "media:1", "línea 1");
  const onInserted = vi.fn();
  const withReq = (text: string, nonce: number) => (
    <NotesPanel resourceKey="media:1" resourceTitle="ep4" source={source()} onClose={() => {}} insertRequest={{ text, nonce }} onInserted={onInserted} />
  );
  const { rerender } = render(withReq("[01:05] hello", 1));
  await waitFor(() => expect(editor()).toHaveValue("línea 1\n[01:05] hello "));
  expect(onInserted).toHaveBeenCalledTimes(1);
  editor().focus();
  editor().setSelectionRange(0, 0);
  rerender(withReq("[00:01] hi", 2));
  await waitFor(() => expect(editor()).toHaveValue("[00:01] hi línea 1\n[01:05] hello "));
  await waitFor(async () => expect(await getNote(db, "media:1")).toBe("[00:01] hi línea 1\n[01:05] hello "), { timeout: 2000 });
});
