import { create } from "zustand";
import { getDb } from "../db";
import { localDate } from "../routine/dates";
import { recordSession, type Activity } from "./sessionsRepo";

interface TimerState {
  entryId: number | null;
  label: string | null;
  activity: Activity | null;
  startedAtMs: number | null;
  elapsedSeconds: number;
  start(entryId: number, activity: Activity, label?: string): Promise<void>;
  stop(): Promise<void>;
  tick(): void;
}

const localDateTime = (ms: number) => {
  const d = new Date(ms);
  return `${localDate(d)}T${d.toTimeString().slice(0, 8)}`;
};

export const useTimer = create<TimerState>()((set, get) => ({
  entryId: null,
  label: null,
  activity: null,
  startedAtMs: null,
  elapsedSeconds: 0,

  async start(entryId, activity, label) {
    await get().stop();
    set({ entryId, activity, label: label ?? null, startedAtMs: Date.now(), elapsedSeconds: 0 });
  },

  async stop() {
    const { entryId, activity, startedAtMs } = get();
    set({ entryId: null, label: null, activity: null, startedAtMs: null, elapsedSeconds: 0 });
    if (startedAtMs === null || activity === null) return;
    const seconds = Math.round((Date.now() - startedAtMs) / 1000);
    await recordSession(getDb(), { entryId, activity, startedAt: localDateTime(startedAtMs), seconds });
  },

  // Se calcula desde el reloj para no derivar si la ventana se suspende.
  tick() {
    const { startedAtMs } = get();
    if (startedAtMs !== null) set({ elapsedSeconds: Math.round((Date.now() - startedAtMs) / 1000) });
  },
}));
