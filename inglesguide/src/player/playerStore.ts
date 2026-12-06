import { create } from "zustand";
import type { MediaItem } from "../library/libraryRepo";

interface PlayerState {
  queue: MediaItem[];
  index: number;
  autoAdvance: boolean;
  activeMediaTimeSec: number;
  load(queue: MediaItem[], startIndex: number): void;
  next(): void;
  prev(): void;
  setAutoAdvance(v: boolean): void;
  setTime(sec: number): void;
}

export const firstUnfinished = (items: MediaItem[]) => Math.max(0, items.findIndex((m) => m.status !== "done"));

export const usePlayer = create<PlayerState>()((set, get) => ({
  queue: [],
  index: 0,
  autoAdvance: true,
  activeMediaTimeSec: 0,
  load: (queue, startIndex) => set({ queue, index: Math.min(Math.max(0, startIndex), Math.max(0, queue.length - 1)), activeMediaTimeSec: 0 }),
  next: () => set({ index: Math.min(get().index + 1, Math.max(0, get().queue.length - 1)), activeMediaTimeSec: 0 }),
  prev: () => set({ index: Math.max(get().index - 1, 0), activeMediaTimeSec: 0 }),
  setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
  setTime: (activeMediaTimeSec) => set({ activeMediaTimeSec }),
}));
