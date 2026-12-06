import { create } from "zustand";
import type { MediaKind } from "../library/libraryRepo";

export type View =
  | { name: "today" }
  | { name: "routine" }
  | { name: "library"; kind?: MediaKind | "av" }
  | { name: "pdf"; mediaId: number; page: "last" | number }
  | { name: "player"; mediaId?: number; collectionId?: number }
  | { name: "unavailable"; reason: string };

export const useNav = create<{ view: View; go(v: View): void }>()((set) => ({
  view: { name: "today" },
  go: (view) => set({ view }),
}));
