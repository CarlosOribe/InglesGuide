import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

afterEach(cleanup);
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { AnnotationLayer } from "./AnnotationLayer";
import { AnnotationToolbar, useAnnotationTools } from "./useAnnotationTools";
import { createAnnotation, listAnnotations } from "./annotationsRepo";
import { flushAllNotes } from "../notes/pendingSaves";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
});

function Harness({ page = 1, size = { w: 600, h: 800 }, onGoPage }: { page?: number; size?: { w: number; h: number }; onGoPage?: (p: number) => void }) {
  const tools = useAnnotationTools();
  return (
    <>
      <AnnotationToolbar tools={tools} />
      <AnnotationLayer mediaId={1} page={page} size={size} tool={tools.tool} color={tools.color} hideAnswers={tools.hideAnswers} undo={tools.undo} onGoPage={onGoPage} />
    </>
  );
}

const layer = () => screen.getByRole("group", { name: /Anotaciones de la página/ });
const click = (el: Element, x: number, y: number) => {
  fireEvent.pointerDown(el, { clientX: x, clientY: y, button: 0 });
  fireEvent.pointerUp(el, { clientX: x, clientY: y, button: 0 });
};

test("en modo Texto un clic crea un campo enfocado y al salir se guarda", async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Texto" }));
  click(layer(), 60, 80);
  const box = await screen.findByRole("textbox", { name: "Respuesta" });
  expect(box).toHaveFocus();
  expect(box.parentElement!.style.left).toBe("10%");
  fireEvent.change(box, { target: { value: "has been raining" } });
  fireEvent.blur(box);
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([expect.objectContaining({ kind: "text", text: "has been raining", color: "ink" })]));
});

test("descarta cuadros vacíos o en blanco", async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Texto" }));
  click(layer(), 60, 80);
  const box = await screen.findByRole("textbox", { name: "Respuesta" });
  fireEvent.change(box, { target: { value: "   " } });
  fireEvent.blur(box);
  await waitFor(() => expect(screen.queryByRole("textbox", { name: "Respuesta" })).toBeNull());
  expect(await listAnnotations(db, 1, 1)).toEqual([]);
});

test("modo Resaltar crea un rectángulo al arrastrar", async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Resaltar" }));
  fireEvent.pointerDown(layer(), { clientX: 60, clientY: 80, button: 0 });
  fireEvent.pointerMove(layer(), { clientX: 200, clientY: 100 });
  fireEvent.pointerUp(layer(), { clientX: 300, clientY: 120, button: 0 });
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([expect.objectContaining({ kind: "highlight", color: "yellow", rects: [[0.1, 0.1, 0.4, 0.05]] })]));
});

test("Supr borra y Ctrl+Z restaura", async () => {
  const a = await createAnnotation(db, { media_id: 1, page: 1, kind: "highlight", rects: [[0.1, 0.1, 0.4, 0.05]], text: null, color: "yellow" });
  render(<Harness />);
  const hl = await screen.findByTestId(`ann-${a.id}`);
  click(hl, 100, 90);
  fireEvent.keyDown(window, { key: "Delete" });
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([]));
  await waitFor(() => expect(screen.queryByTestId(`ann-${a.id}`)).toBeNull());
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([a]));
  expect(await screen.findByTestId(`ann-${a.id}`)).toBeInTheDocument();
});

test("Ocultar respuestas oculta los cuadros, no los resaltados", async () => {
  await createAnnotation(db, { media_id: 1, page: 1, kind: "text", rects: [[0.1, 0.1, 0.2, 0.02]], text: "x", color: "ink" });
  const h = await createAnnotation(db, { media_id: 1, page: 1, kind: "highlight", rects: [[0.1, 0.3, 0.4, 0.05]], text: null, color: "green" });
  render(<Harness />);
  await screen.findByRole("textbox", { name: "Respuesta" });
  fireEvent.click(screen.getByRole("button", { name: "Ocultar respuestas" }));
  expect(screen.queryByRole("textbox", { name: "Respuesta" })).toBeNull();
  expect(screen.getByTestId(`ann-${h.id}`)).toBeInTheDocument();
});

test("posiciona en porcentajes, igual a cualquier zoom", async () => {
  const h = await createAnnotation(db, { media_id: 1, page: 1, kind: "highlight", rects: [[0.25, 0.5, 0.4, 0.05]], text: null, color: "pink" });
  const { rerender } = render(<Harness />);
  const el = await screen.findByTestId(`ann-${h.id}`);
  expect([el.style.left, el.style.top, el.style.width]).toEqual(["25%", "50%", "40%"]);
  rerender(<Harness size={{ w: 1200, h: 1600 }} />);
  expect([el.style.left, el.style.top, el.style.width]).toEqual(["25%", "50%", "40%"]);
});

test("cambiar de página guarda el cuadro en edición", async () => {
  const { rerender } = render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Texto" }));
  click(layer(), 60, 80);
  const box = await screen.findByRole("textbox", { name: "Respuesta" });
  fireEvent.change(box, { target: { value: "have been studying" } });
  rerender(<Harness page={2} />);
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([expect.objectContaining({ page: 1, text: "have been studying" })]));
  expect(await listAnnotations(db, 1, 2)).toEqual([]);
});

test("atajos ignorados mientras se escribe; activos fuera", async () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "t" });
  expect(screen.getByRole("button", { name: "Texto" })).toHaveAttribute("aria-pressed", "true");
  click(layer(), 60, 80);
  const box = await screen.findByRole("textbox", { name: "Respuesta" });
  await act(async () => {
    fireEvent.keyDown(box, { key: "h" });
  });
  expect(screen.getByRole("button", { name: "Texto" })).toHaveAttribute("aria-pressed", "true");
});

test("cerrar la ventana guarda el cuadro en edición", async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Texto" }));
  click(layer(), 60, 80);
  const box = await screen.findByRole("textbox", { name: "Respuesta" });
  fireEvent.change(box, { target: { value: "has been raining" } });
  await flushAllNotes();
  expect(await listAnnotations(db, 1, 1)).toEqual([expect.objectContaining({ text: "has been raining" })]);
});

test("deshacer algo de otra página lleva a esa página", async () => {
  const onGoPage = vi.fn();
  const { rerender } = render(<Harness onGoPage={onGoPage} />);
  fireEvent.click(screen.getByRole("button", { name: "Resaltar" }));
  fireEvent.pointerDown(layer(), { clientX: 60, clientY: 80, button: 0 });
  fireEvent.pointerUp(layer(), { clientX: 300, clientY: 120, button: 0 });
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toHaveLength(1));
  rerender(<Harness page={2} onGoPage={onGoPage} />);
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  await waitFor(async () => expect(await listAnnotations(db, 1, 1)).toEqual([]));
  expect(onGoPage).toHaveBeenCalledWith(1);
});

test("Supr sostenido no borra de nuevo", async () => {
  const a = await createAnnotation(db, { media_id: 1, page: 1, kind: "highlight", rects: [[0.1, 0.1, 0.4, 0.05]], text: null, color: "yellow" });
  render(<Harness />);
  click(await screen.findByTestId(`ann-${a.id}`), 100, 90);
  fireEvent.keyDown(window, { key: "Delete", repeat: true });
  await new Promise((r) => setTimeout(r, 30));
  expect(await listAnnotations(db, 1, 1)).toEqual([a]);
});

test("un resaltado creado mientras carga la página no desaparece", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const slow: Db = {
    execute: (sql, params) => db.execute(sql, params),
    select: async <T,>(sql: string, params?: unknown[]) => {
      const rows = await db.select<T>(sql, params); // la consulta corre ya; la respuesta llega tarde
      if (/FROM pdf_annotations WHERE media_id/i.test(sql)) await gate;
      return rows;
    },
  };
  setDb(slow);
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Resaltar" }));
  fireEvent.pointerDown(layer(), { clientX: 60, clientY: 80, button: 0 });
  fireEvent.pointerUp(layer(), { clientX: 300, clientY: 120, button: 0 });
  await waitFor(async () => expect(await db.select("SELECT id FROM pdf_annotations")).toHaveLength(1));
  const [{ id }] = await db.select<{ id: number }>("SELECT id FROM pdf_annotations");
  await waitFor(() => expect(screen.getByTestId(`ann-${id}`)).toBeInTheDocument());
  release();
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.getByTestId(`ann-${id}`)).toBeInTheDocument();
});
