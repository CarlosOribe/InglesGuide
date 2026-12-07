import { create } from "zustand";
import type { MediaKind } from "../library/libraryRepo";

export type View =
  | { name: "today" }
  | { name: "routine" }
  | { name: "library"; kind?: MediaKind | "av"; folder?: string }
  | { name: "pdf"; mediaId: number; page: "last" | number }
  | { name: "player"; mediaId?: number; collectionId?: number; at?: number }
  | { name: "notebook"; key?: string }
  | { name: "progress" }
  | { name: "settings" }
  | { name: "unavailable"; reason: string };

export const useNav = create<{ view: View; prev: View | null; go(v: View): void; back(): void }>()((set) => ({
  view: { name: "today" },
  prev: null,
  go: (view) => set((s) => ({ view, prev: s.view })),
  back: () => set((s) => ({ view: s.prev ?? { name: "today" }, prev: null })),
}));
