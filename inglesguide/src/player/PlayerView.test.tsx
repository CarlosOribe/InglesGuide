import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, listMedia, rebuildFolderCollections, setProgress, setSetting } from "../library/libraryRepo";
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

describe("controles de escucha", () => {
  let vid: number;
  let play: ReturnType<typeof vi.fn<() => Promise<void>>>;
  beforeEach(async () => {
    await importScan(db, [{ path: "/v/clase.mp4", folder: "/v", name: "clase.mp4", kind: "video_local" }]);
    vid = (await listMedia(db)).find((m) => m.kind === "video_local")!.id;
    play = vi.fn(async () => {});
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  async function openVideo() {
    const r = render(<PlayerView mediaId={vid} />);
    await screen.findByRole("heading", { name: "clase" });
    const video = r.container.querySelector("video")!;
    loaded(video);
    return { ...r, video };
  }

  test("el video usa los controles de la app, no los del sistema", async () => {
    const { video } = await openVideo();
    expect(video.hasAttribute("controls")).toBe(false);
  });

  test("−5 s retrocede cinco segundos", async () => {
    const { video } = await openVideo();
    video.currentTime = 20;
    fireEvent.click(screen.getByRole("button", { name: "−5 s" }));
    expect(video.currentTime).toBe(15);
  });

  test("la velocidad sube con «.» y se recuerda por recurso", async () => {
    const { video, unmount } = await openVideo();
    fireEvent.keyDown(window, { key: "." });
    expect(video.playbackRate).toBe(1.1);
    await vi.waitFor(async () => expect((await db.select<{ value: string }>("SELECT value FROM app_settings WHERE key = ?", [`speed:${vid}`]))[0]?.value).toBe("1.1"));
    unmount();
    const again = await openVideo();
    await vi.waitFor(() => expect(again.video.playbackRate).toBe(1.1));
  });

  test("A y B arman un bucle que vuelve a A al pasar B", async () => {
    const { video, container } = await openVideo();
    video.currentTime = 4;
    fireEvent.keyDown(window, { key: "a" });
    video.currentTime = 10;
    fireEvent.keyDown(window, { key: "b" });
    expect(container.querySelector(".loop-band")).not.toBeNull();
    video.currentTime = 10.2;
    fireEvent(video, new Event("timeupdate"));
    expect(video.currentTime).toBe(4);
  });

  test("Espacio en las notas no pausa ni reproduce", async () => {
    await setSetting(db, "notes_panel_open", true);
    const { container } = await openVideo();
    const note = await vi.waitFor(() => container.querySelector<HTMLTextAreaElement>(".notes-panel textarea")!);
    fireEvent.keyDown(note, { key: " " });
    expect(play).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: " " });
    expect(play).toHaveBeenCalled();
  });

  test("cambiar de pista quita el bucle", async () => {
    await importScan(db, [{ path: "/v/clase2.mp4", folder: "/v", name: "clase2.mp4", kind: "video_local" }]);
    await rebuildFolderCollections(db);
    const { video, container } = await openVideo();
    video.currentTime = 4;
    fireEvent.keyDown(window, { key: "a" });
    video.currentTime = 10;
    fireEvent.keyDown(window, { key: "b" });
    expect(container.querySelector(".loop-band")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Siguiente/ }));
    await vi.waitFor(() => expect(container.querySelector(".loop-band")).toBeNull());
  });
});
