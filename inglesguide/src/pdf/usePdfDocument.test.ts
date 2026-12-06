import { beforeEach, expect, test, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import * as pdfjs from "pdfjs-dist";
import { usePdfDocument } from "./usePdfDocument";

vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
const getDocument = vi.mocked(pdfjs.getDocument);

// En pdfjs 6 se destruye la tarea de carga (libera documento y worker), no el documento.
const task = (promise: Promise<unknown>) => ({ promise, destroy: vi.fn(async () => {}) });
const doc = () => ({ numPages: 3 });

beforeEach(() => {
  vi.clearAllMocks();
});

test("carga una vez por url", async () => {
  const d = doc();
  getDocument.mockReturnValue(task(Promise.resolve(d)) as never);
  const { result, rerender } = renderHook(({ url }) => usePdfDocument(url), { initialProps: { url: "a.pdf" } });
  await waitFor(() => expect(result.current.doc).toBe(d));
  rerender({ url: "a.pdf" });
  expect(getDocument).toHaveBeenCalledTimes(1);
  expect(getDocument).toHaveBeenCalledWith({ url: "a.pdf" });
});

test("destruye el documento al cambiar de libro", async () => {
  const b = doc();
  const ta = task(Promise.resolve(doc()));
  const tb = task(Promise.resolve(b));
  getDocument.mockReturnValueOnce(ta as never).mockReturnValueOnce(tb as never);
  const { result, rerender } = renderHook(({ url }) => usePdfDocument(url), { initialProps: { url: "a.pdf" } });
  await waitFor(() => expect(result.current.doc).not.toBeNull());
  rerender({ url: "b.pdf" });
  await waitFor(() => expect(result.current.doc).toBe(b));
  expect(ta.destroy).toHaveBeenCalledTimes(1);
  expect(tb.destroy).not.toHaveBeenCalled();
});

test("error legible", async () => {
  getDocument.mockReturnValue(task(Promise.reject(new Error("Invalid PDF structure"))) as never);
  const { result } = renderHook(() => usePdfDocument("roto.pdf"));
  await waitFor(() => expect(result.current.error).toMatch(/Invalid PDF/));
  expect(result.current.doc).toBeNull();
});

test("cambiar de libro antes de que cargue cancela la carga anterior y no la muestra", async () => {
  let resolveA!: (d: unknown) => void;
  const ta = task(new Promise((r) => (resolveA = r)));
  const b = doc();
  getDocument.mockReturnValueOnce(ta as never).mockReturnValueOnce(task(Promise.resolve(b)) as never);
  const { result, rerender } = renderHook(({ url }) => usePdfDocument(url), { initialProps: { url: "a.pdf" } });
  rerender({ url: "b.pdf" });
  expect(ta.destroy).toHaveBeenCalledTimes(1);
  resolveA(doc());
  await waitFor(() => expect(result.current.doc).toBe(b));
});
