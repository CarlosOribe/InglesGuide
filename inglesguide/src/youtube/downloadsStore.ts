import { create } from "zustand";
import { getDb } from "../db";
import { addFolder } from "../library/libraryActions";
import { rebuildFolderCollections } from "../library/libraryRepo";
import { ytCancel, ytDownload, ytDownloadRoot, type YtDone, type YtProgress } from "../lib/tauriCommands";
import { toLocal } from "./youtubeRepo";

const MESSAGES: Record<string, string> = {
  "yt-dlp-no-instalado": "No encuentro yt-dlp. Instálalo con: sudo pacman -S yt-dlp yt-dlp-ejs",
  "yt-dlp-viejo": "YouTube cambió y yt-dlp quedó viejo. Actualiza con: sudo pacman -Syu yt-dlp yt-dlp-ejs",
  ocupado: "Ya hay una descarga en curso",
};

/** Texto para el usuario de un código de error de yt-dlp (los demás ya vienen legibles). */
export const ytMessage = (code: string) => MESSAGES[code] ?? code;

type Active = YtProgress & { label: string };
/** Lo que hace falta al terminar: el enlace que pasa a archivo y los títulos para avisar qué faltó. */
type Pending = { linkId?: number; titles?: Record<string, string> };

interface DownloadsState {
  active: Active | null;
  result: { failed: string[] } | null;
  error: string | null;
  pending: Pending | null;
  /** Sube con cada descarga terminada: la Biblioteca se recarga. */
  completed: number;
  start(url: string, listTitle: string | null, opts: Pending & { label: string }): Promise<void>;
  cancel(): void;
  dismiss(): void;
}

export const useDownloads = create<DownloadsState>()((set, get) => ({
  active: null,
  result: null,
  error: null,
  pending: null,
  completed: 0,
  async start(url, listTitle, { label, ...pending }) {
    if (get().active) return set({ error: ytMessage("ocupado") });
    set({ active: { label, title: "", percent: 0, index: 1, count: 1 }, pending, result: null, error: null });
    try {
      await ytDownload(url, listTitle);
    } catch (e) {
      set({ active: null, pending: null, error: ytMessage(String(e)) });
    }
  },
  cancel: () => void ytCancel().catch(console.error),
  dismiss: () => set({ result: null, error: null }),
}));

export function handleProgress(p: YtProgress) {
  const active = useDownloads.getState().active;
  if (active) useDownloads.setState({ active: { ...active, ...p, title: p.title || active.title } });
}

export async function handleDone(d: YtDone) {
  const db = getDb();
  const { pending, completed } = useDownloads.getState();
  try {
    await addFolder(db, await ytDownloadRoot()); // idempotente: la carpeta queda conectada una sola vez
    if (pending?.linkId !== undefined && d.files.length === 1) {
      await toLocal(db, pending.linkId, d.files[0]);
      await rebuildFolderCollections(db);
    }
    const failed = d.failed.map((id) => pending?.titles?.[id] ?? id);
    useDownloads.setState({ active: null, pending: null, result: { failed }, completed: completed + 1 });
  } catch (e) {
    useDownloads.setState({ active: null, pending: null, error: `Se descargó, pero no se pudo agregar a la biblioteca: ${String(e)}` });
  }
}

export function handleError({ message }: { message: string }) {
  useDownloads.setState({ active: null, pending: null, error: message === "cancelado" ? null : ytMessage(message) });
}

/** Escucha los eventos de descarga de Rust (una vez, al abrir la app). */
export async function initDownloads() {
  const { listen } = await import("@tauri-apps/api/event");
  await listen<YtProgress>("yt-progress", (e) => handleProgress(e.payload));
  await listen<YtDone>("yt-done", (e) => void handleDone(e.payload));
  await listen<{ message: string }>("yt-error", (e) => handleError(e.payload));
}
