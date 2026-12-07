import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { getMedia, importScan, listMedia, rebuildFolderCollections, setProgress, setSetting } from "../library/libraryRepo";
import { PlayerView } from "./PlayerView";
import { ankiAddNote, ankiDecks, findSubtitles, openAnki } from "../lib/tauriCommands";
import { within } from "@testing-library/react";

vi.mock("@tauri-apps/api/core", () => ({ convertFileSrc: (p: string) => `asset://${p}` }));
const bridge = vi.hoisted(() => ({ make: null as null | ((iframe: HTMLIFrameElement, h: { onReady(): void }) => unknown) }));
vi.mock("./ytBridge", async (orig) => ({ ...(await orig<object>()), createBridge: (i: HTMLIFrameElement, h: { onReady(): void }) => bridge.make!(i, h) }));
vi.mock("../lib/tauriCommands", async (orig) => ({ ...(await orig<object>()), findSubtitles: vi.fn(async () => null), subsModelReady: vi.fn(async () => true), ankiDecks: vi.fn(async () => ["Inglés", "Inglés::Phrasal verbs"]), ankiAddNote: vi.fn(async () => 1), openAnki: vi.fn(async () => {}), hasSubtitles: vi.fn(async (p: string[]) => p.map(() => false)) }));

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

describe("subtítulos", () => {
  const VTT = `WEBVTT

00:00:01.000 --> 00:00:02.000
First line

00:01:05.000 --> 00:01:07.000
Come up with an idea

00:01:10.000 --> 00:01:12.000
Third one`;
  beforeEach(() => {
    vi.mocked(findSubtitles).mockResolvedValue(VTT);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => {});
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.mocked(findSubtitles).mockResolvedValue(null);
    vi.restoreAllMocks();
  });

  async function openAudio() {
    const r = render(<PlayerView mediaId={id} />);
    await screen.findByRole("heading", { name: "ep4" });
    const audio = r.container.querySelector("audio")!;
    loaded(audio);
    await screen.findByRole("region", { name: "Transcripción" });
    return { ...r, audio };
  }
  const at = (audio: HTMLMediaElement, t: number) => {
    audio.currentTime = t;
    fireEvent(audio, new Event("timeupdate"));
  };

  test("muestra la frase que suena", async () => {
    const { audio, container } = await openAudio();
    at(audio, 1.5);
    expect(container.querySelector(".sub-line")).toHaveTextContent("First line");
  });

  test("se pueden ocultar (botón y tecla S) y se recuerda", async () => {
    const { audio, container, unmount } = await openAudio();
    at(audio, 1.5);
    fireEvent.click(screen.getByRole("button", { name: "Ocultar subtítulos (CC)" }));
    expect(container.querySelector(".sub-line")).toBeNull();
    fireEvent.keyDown(window, { key: "s" });
    expect(container.querySelector(".sub-line")).not.toBeNull();
    fireEvent.keyDown(window, { key: "s" });
    await vi.waitFor(async () => expect((await db.select<{ value: string }>("SELECT value FROM app_settings WHERE key = 'subs_visible'"))[0]?.value).toBe("false"));
    unmount();
    await openAudio();
    expect(await screen.findByRole("button", { name: "Mostrar subtítulos (CC)" })).toBeInTheDocument();
  });

  test("clic en una frase de la transcripción salta a su inicio", async () => {
    const { audio } = await openAudio();
    const list = screen.getByRole("region", { name: "Transcripción" });
    fireEvent.click(within(list).getByRole("button", { name: /Third one/ }));
    expect(audio.currentTime).toBe(70);
  });

  test("Repetir (botón y tecla R) pone el bucle en la frase", async () => {
    const { audio, container } = await openAudio();
    const list = screen.getByRole("region", { name: "Transcripción" });
    fireEvent.click(within(list).getAllByRole("button", { name: "Repetir" })[1]);
    expect(container.querySelector(".loop-chip")).toHaveTextContent("Bucle 1:05 – 1:07");
    expect(audio.currentTime).toBe(65);
    fireEvent.keyDown(window, { key: "Escape" });
    at(audio, 1.2);
    fireEvent.keyDown(window, { key: "r" });
    expect(container.querySelector(".loop-chip")).toHaveTextContent("Bucle 0:01 – 0:02");
  });

  test("A notas abre las notas y copia la frase con su marca", async () => {
    await openAudio();
    const list = screen.getByRole("region", { name: "Transcripción" });
    fireEvent.click(within(list).getAllByRole("button", { name: "A notas" })[1]);
    const note = await screen.findByRole("textbox", { name: "Nota" });
    await vi.waitFor(() => expect((note as HTMLTextAreaElement).value).toMatch(/\[01:05\] Come up with an idea $/));
  });

  test("clic en una palabra la captura sin pausar; otro clic marca el tramo; el CC sigue la voz", async () => {
    const { audio, container } = await openAudio();
    at(audio, 65.5);
    const cc = screen.getByRole("group", { name: "Subtítulos (CC)" });
    expect(container.querySelector(".sub-word.is-now")).toHaveTextContent("up");
    fireEvent.click(within(cc).getByRole("button", { name: "up" }));
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    const card = screen.getByRole("form", { name: "Capturar" });
    expect(within(card).getByRole("textbox", { name: "Frente" })).toHaveValue("up");
    fireEvent.click(within(cc).getByRole("button", { name: "with" }));
    expect(within(card).getByRole("textbox", { name: "Frente" })).toHaveValue("up with");
    at(audio, 70.5);
    expect(screen.getByRole("group", { name: "Subtítulos (CC)" })).toHaveTextContent("Third one");
    expect(card).toHaveTextContent("«Come up with an idea» · ep4, 1:05");
    // El recuadro va debajo de la barra de reproducción.
    expect(container.querySelector(".player-bar ~ .sub-box")).not.toBeNull();
  });

  test("con «Pausar al elegir» pausa, deja la frase quieta y al cerrar sigue", async () => {
    await setSetting(db, "capture_pause", true);
    const { audio } = await openAudio();
    Object.defineProperty(audio, "paused", { value: false, configurable: true });
    at(audio, 65.5);
    fireEvent.click(within(screen.getByRole("group", { name: "Subtítulos (CC)" })).getByRole("button", { name: "idea" }));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    at(audio, 70.5);
    expect(screen.getByRole("group", { name: "Subtítulos (CC)" })).toHaveTextContent("Come up with an idea");
    fireEvent.click(within(screen.getByRole("form", { name: "Capturar" })).getByRole("button", { name: "Cancelar" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  test("lo capturado va a notas con su marca y la frase", async () => {
    const { audio } = await openAudio();
    at(audio, 65.5);
    fireEvent.click(within(screen.getByRole("group", { name: "Subtítulos (CC)" })).getByRole("button", { name: "idea" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Reverso" }), { target: { value: "ocurrírsele algo" } });
    fireEvent.click(within(screen.getByRole("form", { name: "Capturar" })).getByRole("button", { name: "A notas" }));
    const note = await screen.findByRole("textbox", { name: "Nota" });
    await vi.waitFor(() => expect((note as HTMLTextAreaElement).value).toMatch(/\[01:05\] idea — ocurrírsele algo \(«Come up with an idea»\) $/));
    expect(screen.queryByRole("form", { name: "Capturar" })).toBeNull();
  });

  test("Capturar frase la manda a Anki con el contexto, y avisa si Anki está cerrado", async () => {
    const { audio } = await openAudio();
    at(audio, 65.5);
    fireEvent.click(within(screen.getByRole("group", { name: "Subtítulos (CC)" })).getByRole("button", { name: "Capturar frase" }));
    const card = screen.getByRole("form", { name: "Capturar" });
    const deck = await within(card).findByRole("combobox", { name: "Mazo de Anki" });
    fireEvent.change(deck, { target: { value: "Inglés::Phrasal verbs" } });
    vi.mocked(ankiAddNote).mockRejectedValueOnce("anki-cerrado");
    fireEvent.click(within(card).getByRole("button", { name: "A Anki" }));
    expect(await within(card).findByRole("alert")).toHaveTextContent("Abre Anki");
    fireEvent.click(within(card).getByRole("button", { name: "A Anki" }));
    await vi.waitFor(() => expect(screen.queryByRole("form", { name: "Capturar" })).toBeNull());
    expect(ankiAddNote).toHaveBeenLastCalledWith("Inglés::Phrasal verbs", "Come up with an idea", "<small>«Come up with an idea» · ep4, 1:05</small>");
  });

  test("con Anki cerrado, «Abrir Anki» lo abre y espera a que aparezcan los mazos", async () => {
    vi.mocked(ankiDecks).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const { audio } = await openAudio();
    at(audio, 65.5);
    fireEvent.click(within(screen.getByRole("group", { name: "Subtítulos (CC)" })).getByRole("button", { name: "idea" }));
    const card = screen.getByRole("form", { name: "Capturar" });
    fireEvent.click(await within(card).findByRole("button", { name: "Abrir Anki" }));
    expect(openAnki).toHaveBeenCalledWith(null);
    expect(await within(card).findByRole("combobox", { name: "Mazo de Anki" }, { timeout: 4000 })).toHaveValue("Inglés");
  });

  test("subtítulos automáticos de antes (sin hora por palabra) ofrecen regenerarse", async () => {
    vi.mocked(findSubtitles).mockResolvedValue(`WEBVTT\n\nNOTE InglesGuide: subtítulos automáticos\n\n00:00:01.000 --> 00:00:02.000\nFirst line\n`);
    await openAudio();
    expect(await screen.findByRole("button", { name: "Regenerar palabra por palabra" })).toBeInTheDocument();
  });

  test("sin subtítulos no aparece nada", async () => {
    vi.mocked(findSubtitles).mockResolvedValue(null);
    const { container } = render(<PlayerView mediaId={id} />);
    await screen.findByRole("heading", { name: "ep4" });
    await vi.waitFor(() => expect(findSubtitles).toHaveBeenCalled());
    expect(container.querySelector(".sub-line")).toBeNull();
    expect(screen.queryByRole("region", { name: "Transcripción" })).toBeNull();
  });
});

describe("enlace de YouTube", () => {
  let fake: { t: number; src: string; seekTo: ReturnType<typeof vi.fn>; setPlaybackRate: ReturnType<typeof vi.fn>; playVideo: ReturnType<typeof vi.fn> };
  let yid: number;
  beforeEach(async () => {
    await db.execute("INSERT INTO media_items (kind, title, path) VALUES ('youtube', 'Clase YT', 'https://www.youtube.com/watch?v=jNQXAC9IVRw')");
    yid = (await listMedia(db, { kind: "youtube" }))[0].id;
    await setProgress(db, yid, 12, 300);
    class FakePlayer {
      t = 0;
      state = 2;
      src: string;
      seekTo = vi.fn((t: number) => (this.t = t));
      setPlaybackRate = vi.fn();
      playVideo = vi.fn(() => (this.state = 1));
      pauseVideo = vi.fn(() => (this.state = 2));
      constructor(iframe: HTMLIFrameElement, h: { onReady(): void }) {
        this.src = iframe.src;
        fake = this as never;
        setTimeout(() => h.onReady());
      }
      getCurrentTime = () => this.t;
      getDuration = () => 300;
      getPlayerState = () => this.state;
      getAvailablePlaybackRates = () => [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
      destroy = vi.fn();
    }
    bridge.make = (i, h) => new FakePlayer(i, h);
  });

  async function openYt() {
    const r = render(<PlayerView mediaId={yid} />);
    await screen.findByRole("heading", { name: "Clase YT" });
    await vi.waitFor(() => expect(fake?.src).toContain("/embed/jNQXAC9IVRw"));
    await vi.waitFor(() => expect(fake.seekTo).toHaveBeenCalledWith(12, true)); // sigue donde iba
    return r;
  }

  test("usa el reproductor de YouTube con los mismos controles", async () => {
    await openYt();
    fake.t = 20;
    fireEvent.click(screen.getByRole("button", { name: "−5 s" }));
    expect(fake.seekTo).toHaveBeenLastCalledWith(15, true);
    fireEvent.keyDown(window, { key: "," });
    expect(fake.setPlaybackRate).toHaveBeenLastCalledWith(0.75);
    expect(screen.queryByRole("option", { name: "0.9×" })).toBeNull(); // YouTube no tiene 0.9
  });

  test("el bucle funciona sondeando el tiempo", async () => {
    await openYt();
    fake.t = 4;
    fireEvent.keyDown(window, { key: "a" });
    fake.t = 10;
    fireEvent.keyDown(window, { key: "b" });
    fake.t = 10.3;
    await vi.waitFor(() => expect(fake.seekTo).toHaveBeenLastCalledWith(4, true), { timeout: 1000 });
  });

  test("pasar de un enlace de YouTube a un archivo deja los controles andando y guarda la posición", async () => {
    await importScan(db, [{ path: "/v/clase.mp4", folder: "/v", name: "clase.mp4", kind: "video_local" }]);
    const local = (await listMedia(db)).find((m) => m.kind === "video_local")!.id;
    await db.execute("INSERT INTO collections (name, kind, description) VALUES ('Mixta', 'manual', 'youtube:Mixta')");
    const [{ id: col }] = await db.select<{ id: number }>("SELECT id FROM collections");
    await db.execute("INSERT INTO collection_items VALUES (?, ?, 0), (?, ?, 1)", [col, yid, col, local]);
    const { container } = render(<PlayerView mediaId={yid} collectionId={col} />);
    await vi.waitFor(() => expect(fake?.seekTo).toHaveBeenCalledWith(12, true));
    fake.t = 50;
    fireEvent.click(screen.getByRole("button", { name: /Siguiente/ }));
    const video = await vi.waitFor(() => container.querySelector("video")!);
    loaded(video);
    video.currentTime = 20;
    fireEvent.click(screen.getByRole("button", { name: "−5 s" }));
    expect(video.currentTime).toBe(15);
    await vi.waitFor(async () => expect((await getMedia(db, yid))?.last_position).toBe(50));
  });

  test("las marcas de las notas usan el tiempo de YouTube", async () => {
    await setSetting(db, "notes_panel_open", true);
    await openYt();
    fake.t = 65;
    fireEvent.click(await screen.findByRole("button", { name: /Insertar marca/ }));
    expect(screen.getByRole("textbox", { name: "Nota" })).toHaveValue("[01:05] ");
  });
});
