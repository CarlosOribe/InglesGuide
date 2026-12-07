import { create } from "zustand";
import { subsCancel, subsGenerate } from "../lib/tauriCommands";

/** Marca que Rust pone en los subtítulos generados (whisper.rs, AUTO_MARK). */
export const AUTO_MARK = "NOTE InglesGuide: subtítulos automáticos";

export type AutoPhase = "modelo" | "audio" | "texto";
type Job = { path: string; phase: AutoPhase; percent: number };

const MESSAGES: Record<string, string> = {
  "whisper-no-instalado": "No encuentro whisper.cpp. Instálalo con: sudo pacman -S whisper-cpp",
  "ffmpeg-no-instalado": "No encuentro ffmpeg. Instálalo con: sudo pacman -S ffmpeg",
  "curl-no-instalado": "No encuentro curl para bajar el modelo de voz. Instálalo con: sudo pacman -S curl",
  ocupado: "Ya se están generando otros subtítulos",
};
const message = (code: string) => MESSAGES[code] ?? `No se pudieron generar los subtítulos: ${code}`;

interface AutoSubsState {
  job: Job | null;
  error: { path: string; message: string } | null;
  /** Sube con cada archivo terminado: el reproductor vuelve a buscar sus subtítulos. */
  finished: number;
  generate(path: string): Promise<void>;
  cancel(): void;
}

export const useAutoSubs = create<AutoSubsState>()((set, get) => ({
  job: null,
  error: null,
  finished: 0,
  async generate(path) {
    if (get().job) return set({ error: { path, message: message("ocupado") } });
    set({ job: { path, phase: "audio", percent: 0 }, error: null });
    try {
      await subsGenerate(path);
    } catch (e) {
      set({ job: null, error: { path, message: message(String(e)) } });
    }
  },
  cancel: () => void subsCancel().catch(console.error),
}));

export function handleProgress(p: Job) {
  if (useAutoSubs.getState().job?.path === p.path) useAutoSubs.setState({ job: p });
}
export function handleDone() {
  useAutoSubs.setState((s) => ({ job: null, finished: s.finished + 1 }));
}
export function handleError({ path, message: code }: { path: string; message: string }) {
  useAutoSubs.setState({ job: null, error: code === "cancelado" ? null : { path, message: message(code) } });
}

/** Escucha los eventos de whisper.rs (una vez, al abrir la app). */
export async function initAutoSubs() {
  const { listen } = await import("@tauri-apps/api/event");
  await listen<Job>("subs-progress", (e) => handleProgress(e.payload));
  await listen("subs-done", () => handleDone());
  await listen<{ path: string; message: string }>("subs-error", (e) => handleError(e.payload));
}
