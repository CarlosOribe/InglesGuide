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
  /** Los que esperan su turno (whisper trabaja de a uno). */
  queue: string[];
  /** Avance de la tanda: cuántos van de cuántos. */
  batch: { done: number; total: number } | null;
  error: { path: string; message: string } | null;
  /** Sube con cada archivo terminado: el reproductor vuelve a buscar sus subtítulos. */
  finished: number;
  /** Agrega a la cola (sin repetir) y arranca si no hay nada en curso. */
  generate(...paths: string[]): void;
  /** Corta el actual y vacía la cola. */
  cancel(): void;
}

export const useAutoSubs = create<AutoSubsState>()((set, get) => ({
  job: null,
  queue: [],
  batch: null,
  error: null,
  finished: 0,
  generate(...paths) {
    const { job, queue, batch } = get();
    const fresh = [...new Set(paths)].filter((p) => p !== job?.path && !queue.includes(p));
    if (!fresh.length) return;
    set({ queue: [...queue, ...fresh], batch: { done: batch?.done ?? 0, total: (batch?.total ?? (job ? 1 : 0)) + fresh.length }, error: null });
    if (!job) void startNext();
  },
  cancel: () => {
    set({ queue: [] });
    void subsCancel().catch(console.error);
  },
}));

async function startNext() {
  const [next, ...rest] = useAutoSubs.getState().queue;
  if (!next) return useAutoSubs.setState({ job: null, batch: null });
  useAutoSubs.setState({ job: { path: next, phase: "audio", percent: 0 }, queue: rest });
  try {
    await subsGenerate(next);
  } catch (e) {
    finishOne({ error: { path: next, message: message(String(e)) } });
  }
}

/** Cierra el archivo en curso y sigue con la cola. */
function finishOne(extra: Partial<AutoSubsState>) {
  useAutoSubs.setState((s) => ({ job: null, batch: s.batch && { ...s.batch, done: s.batch.done + 1 }, ...extra }));
  void startNext();
}

export function handleProgress(p: Job) {
  if (useAutoSubs.getState().job?.path === p.path) useAutoSubs.setState({ job: p });
}
export function handleDone() {
  finishOne({ finished: useAutoSubs.getState().finished + 1 });
}
export function handleError({ path, message: code }: { path: string; message: string }) {
  if (code === "cancelado") return useAutoSubs.setState({ job: null, queue: [], batch: null, error: null });
  // Si falta un programa, fallarían todos: se corta la tanda.
  if (code.endsWith("-no-instalado")) return useAutoSubs.setState({ job: null, queue: [], batch: null, error: { path, message: message(code) } });
  finishOne({ error: { path, message: message(code) } });
}

/** Escucha los eventos de whisper.rs (una vez, al abrir la app). */
export async function initAutoSubs() {
  const { listen } = await import("@tauri-apps/api/event");
  await listen<Job>("subs-progress", (e) => handleProgress(e.payload));
  await listen("subs-done", () => handleDone());
  await listen<{ path: string; message: string }>("subs-error", (e) => handleError(e.payload));
}
