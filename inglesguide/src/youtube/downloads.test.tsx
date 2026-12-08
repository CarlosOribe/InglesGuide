import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setDb } from "../db";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { getMedia, listMedia } from "../library/libraryRepo";
import { addLinks } from "./youtubeRepo";
import { handleDone, handleError, useDownloads, ytMessage } from "./downloadsStore";
import { DownloadIndicator } from "./DownloadIndicator";
import { YoutubeAdd } from "./YoutubeAdd";
import * as cmds from "../lib/tauriCommands";

vi.mock("../lib/tauriCommands", async (orig) => ({
  ...(await orig<object>()),
  ytProbe: vi.fn(),
  ytDownload: vi.fn(async () => {}),
  ytCancel: vi.fn(async () => {}),
  ytFetchSubs: vi.fn(async () => true),
  ytDownloadRoot: vi.fn(async () => "/v/InglesGuide"),
  allowAssetPath: vi.fn(async () => {}),
  scanFolder: vi.fn(async () => [{ path: "/v/InglesGuide/Videos sueltos/Clase.mp4", folder: "/v/InglesGuide/Videos sueltos", name: "Clase.mp4", kind: "video_local" }]),
}));

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  setDb(db);
  useDownloads.setState({ active: null, result: null, error: null, pending: null, completed: 0 });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("los códigos de error tienen su texto", () => {
  expect(ytMessage("yt-dlp-no-instalado")).toBe("No encuentro yt-dlp. Instálalo con: sudo pacman -S yt-dlp yt-dlp-ejs");
  expect(ytMessage("yt-dlp-viejo")).toBe("YouTube cambió y yt-dlp quedó viejo. Actualiza con: sudo pacman -Syu yt-dlp yt-dlp-ejs");
  expect(ytMessage("ocupado")).toBe("Ya hay una descarga en curso");
  expect(ytMessage("[youtube] x: Private video")).toBe("[youtube] x: Private video");
});

test("al terminar se agrega la carpeta y el enlace pasa a archivo sin perder el id", async () => {
  const [id] = await addLinks(db, [{ id: "aaaaaaaaaaa", title: "Clase" }], null);
  await useDownloads.getState().start("https://www.youtube.com/watch?v=aaaaaaaaaaa", null, { label: "Clase", linkId: id });
  expect(cmds.ytDownload).toHaveBeenCalledWith("https://www.youtube.com/watch?v=aaaaaaaaaaa", null);
  await handleDone({ folder: "/v/InglesGuide/Videos sueltos", files: ["/v/InglesGuide/Videos sueltos/Clase.mp4"], failed: [] });
  expect(await getMedia(db, id)).toMatchObject({ kind: "video_local", path: "/v/InglesGuide/Videos sueltos/Clase.mp4" });
  expect(await listMedia(db)).toHaveLength(1);
  expect(useDownloads.getState()).toMatchObject({ active: null, result: { failed: [] }, completed: 1 });
});

test("una lista avisa con sus títulos qué videos faltaron", async () => {
  await useDownloads.getState().start("https://www.youtube.com/playlist?list=X", "Curso", { label: "Curso", titles: { aaaaaaaaaaa: "Clase privada" } });
  await handleDone({ folder: "/v/InglesGuide/Curso", files: ["/v/InglesGuide/Curso/001 - Uno.mp4"], failed: ["aaaaaaaaaaa"] });
  render(<DownloadIndicator />);
  expect(screen.getByText(/Faltaron 1: Clase privada/)).toBeInTheDocument();
});

test("cancelar no deja error; un error se muestra con su texto", async () => {
  await useDownloads.getState().start("u", null, { label: "Clase" });
  handleError({ message: "cancelado" });
  expect(useDownloads.getState()).toMatchObject({ active: null, error: null });
  await useDownloads.getState().start("u", null, { label: "Clase" });
  handleError({ message: "yt-dlp-viejo" });
  render(<DownloadIndicator />);
  expect(screen.getByRole("alert")).toHaveTextContent("YouTube cambió y yt-dlp quedó viejo");
});

test("el indicador muestra el avance y cancela", async () => {
  useDownloads.setState({ active: { label: "Curso", title: "Clase 2", percent: 42.4, index: 2, count: 10 } });
  render(<DownloadIndicator />);
  expect(screen.getByText(/42 %/)).toBeInTheDocument();
  expect(screen.getByText(/2 de 10/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar descarga" }));
  expect(cmds.ytCancel).toHaveBeenCalled();
});

test("Agregar de YouTube: consulta, y Guardar enlace guarda y baja subtítulos", async () => {
  vi.mocked(cmds.ytProbe).mockResolvedValue({ id: "jNQXAC9IVRw", title: "Me at the zoo", playlist: false, entries: [{ id: "jNQXAC9IVRw", title: "Me at the zoo" }], approxBytes: 800_000 });
  const onClose = vi.fn();
  render(<YoutubeAdd onClose={onClose} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "https://youtu.be/jNQXAC9IVRw" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText("Me at the zoo")).toBeInTheDocument();
  expect(screen.getByText(/0,8 MB/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Guardar enlace/ }));
  await waitFor(() => expect(cmds.ytFetchSubs).toHaveBeenCalledWith("jNQXAC9IVRw"));
  expect((await listMedia(db, { kind: "youtube" })).map((m) => m.title)).toEqual(["Me at the zoo"]);
  expect(onClose).toHaveBeenCalled();
});

test("Agregar de YouTube: Descargar arranca la descarga; con otra en curso no se puede", async () => {
  vi.mocked(cmds.ytProbe).mockResolvedValue({ id: "PL1", title: "Curso", playlist: true, entries: [{ id: "aaaaaaaaaaa", title: "Uno" }, { id: "bbbbbbbbbbb", title: "Dos" }], approxBytes: null });
  const { unmount } = render(<YoutubeAdd onClose={() => {}} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "https://www.youtube.com/playlist?list=X" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText(/Lista · 2 videos/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Descargar/ }));
  await waitFor(() => expect(cmds.ytDownload).toHaveBeenCalledWith("https://www.youtube.com/playlist?list=X", "Curso"));
  unmount();
  render(<YoutubeAdd onClose={() => {}} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "https://www.youtube.com/playlist?list=X" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText("Ya hay una descarga en curso")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Descargar/ })).toBeDisabled();
});

test("Agregar de YouTube: avisa si yt-dlp no está o está viejo, y si el enlace no es https", async () => {
  vi.mocked(cmds.ytProbe).mockRejectedValue("yt-dlp-no-instalado");
  render(<YoutubeAdd onClose={() => {}} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "https://youtu.be/jNQXAC9IVRw" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No encuentro yt-dlp. Instálalo con: sudo pacman -S yt-dlp yt-dlp-ejs");
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "http://vimeo.com/1" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Pega un enlace que empiece con https://");
});

test("Agregar de internet: de otra página solo se puede descargar, y la lista se baja ordenada", async () => {
  vi.mocked(cmds.ytProbe).mockResolvedValue({ id: "c1", title: "Charlas TED", playlist: true, entries: [{ id: "t1", title: "Una" }, { id: "t2", title: "Dos" }], approxBytes: null });
  render(<YoutubeAdd onClose={() => {}} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText("Enlace del video o la lista"), { target: { value: "https://www.ted.com/playlists/1" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  expect(await screen.findByText(/Lista · 2 videos/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Guardar enlace/ })).not.toBeInTheDocument();
  expect(screen.getByText(/Solo YouTube se puede ver sin descargar/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Descargar/ }));
  await waitFor(() => expect(cmds.ytDownload).toHaveBeenCalledWith("https://www.ted.com/playlists/1", "Charlas TED"));
});
