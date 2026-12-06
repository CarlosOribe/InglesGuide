import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, listMedia, rebuildFolderCollections, setProgress } from "../library/libraryRepo";
import { PlayerView } from "./PlayerView";

vi.mock("@tauri-apps/api/core", () => ({ convertFileSrc: (p: string) => `asset://${p}` }));

let db: Db;
let id: number;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  await importScan(db, [{ path: "/p/ep4.mp3", folder: "/p", name: "ep4.mp3", kind: "audio_local" }]);
  [{ id }] = await listMedia(db);
  await setProgress(db, id, 10, 300);
});
afterEach(cleanup);

const loaded = (el: HTMLMediaElement) => {
  Object.defineProperty(el, "duration", { value: 300, configurable: true });
  fireEvent(el, new Event("loadedmetadata"));
};

test('el reproductor empieza en "at" en lugar de la última posición', async () => {
  const { container } = render(<PlayerView mediaId={id} at={42} />);
  await screen.findByRole("heading", { name: "ep4" });
  const audio = container.querySelector("audio")!;
  loaded(audio);
  await vi.waitFor(() => expect(audio.currentTime).toBe(42));
});

test("un recurso quitado muestra el aviso y no intenta reproducir", async () => {
  await db.execute("UPDATE media_items SET removed = 1 WHERE id = ?", [id]);
  const { container } = render(<PlayerView mediaId={id} />);
  expect(await screen.findByText(/fue quitado de la biblioteca/)).toBeInTheDocument();
  expect(container.querySelector("audio")).toBeNull();
});

test("el selector de listas no ofrece estantes de PDFs", async () => {
  await importScan(db, [{ path: "/l/a.pdf", folder: "/l", name: "a.pdf", kind: "pdf" }]);
  await rebuildFolderCollections(db);
  render(<PlayerView mediaId={id} />);
  await screen.findByRole("option", { name: "p" });
  expect(screen.queryByRole("option", { name: "l" })).toBeNull();
});
