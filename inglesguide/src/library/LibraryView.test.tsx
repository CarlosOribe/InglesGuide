import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, rebuildFolderCollections } from "./libraryRepo";
import { useNav } from "../nav/navStore";
import { LibraryView } from "./LibraryView";

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  await importScan(db, [
    { path: "/l/Grammar.pdf", folder: "/l", name: "Grammar.pdf", kind: "pdf" },
    { path: "/l/Vocab.pdf", folder: "/l", name: "Vocab.pdf", kind: "pdf" },
    { path: "/m/Otro.pdf", folder: "/m", name: "Otro.pdf", kind: "pdf" },
  ]);
  await rebuildFolderCollections(db);
});
afterEach(cleanup);

const titles = () => [...document.querySelectorAll(".mini-title")].map((e) => e.textContent);

test("un estante de PDFs aparece en Listas por carpeta y abre sus libros", async () => {
  render(<LibraryView />);
  fireEvent.click(screen.getByRole("button", { name: "Listas por carpeta" }));
  const boxes = await screen.findAllByRole("button", { name: /terminados/ });
  const box = boxes.find((b) => b.querySelector(".box-name")?.textContent === "l")!;
  expect(box).toHaveTextContent("0 de 2 terminados");
  fireEvent.click(box);
  expect(useNav.getState().view).toEqual({ name: "library", kind: "pdf", folder: "/l" });
});

test("con carpeta solo muestra sus libros; el chip quita el filtro", async () => {
  render(<LibraryView kind="pdf" folder="/l" />);
  await waitFor(() => expect(titles()).toEqual(["Grammar", "Vocab"]));
  fireEvent.click(screen.getByRole("button", { name: "Carpeta: l · quitar filtro" }));
  await waitFor(() => expect(titles()).toHaveLength(3));
});

test("YouTube: pestaña propia, enlaces con nube y acción Descargar", async () => {
  const { addLinks } = await import("../youtube/youtubeRepo");
  const { useDownloads } = await import("../youtube/downloadsStore");
  const start = vi.spyOn(useDownloads.getState(), "start").mockResolvedValue();
  useDownloads.setState({ start });
  const [id] = await addLinks(db, [{ id: "jNQXAC9IVRw", title: "Me at the zoo" }], null);
  render(<LibraryView />);
  fireEvent.click(await screen.findByRole("button", { name: "YouTube" }));
  expect(await screen.findByText("Me at the zoo")).toBeInTheDocument();
  expect(screen.getByText(/Enlace de YouTube/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Descargar Me at the zoo" }));
  expect(start).toHaveBeenCalledWith("https://www.youtube.com/watch?v=jNQXAC9IVRw", null, { label: "Me at the zoo", linkId: id });
  fireEvent.click(screen.getByRole("button", { name: /Agregar de YouTube/ }));
  expect(screen.getByRole("region", { name: "Agregar de YouTube" })).toBeInTheDocument();
});

test("los enlaces de YouTube cuentan como videos", async () => {
  const { addLinks } = await import("../youtube/youtubeRepo");
  await addLinks(db, [{ id: "jNQXAC9IVRw", title: "Me at the zoo" }], null);
  render(<LibraryView kind="av" />);
  expect(await screen.findByText("Me at the zoo")).toBeInTheDocument();
});
