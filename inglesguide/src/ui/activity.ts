import { BookOpen, Headphones, Clapperboard, Layers, Feather, type LucideIcon } from "lucide-react";
import type { Db } from "../db/db";
import { collectionItems, listCollections, type MediaKind } from "../library/libraryRepo";
import type { LinkKind } from "../routine/parseRoutine";

/** Cada actividad es un "color de lomo" (ver .tone-* en app.css). */
export type Tone = "pdf" | "audio" | "video" | "anki" | "libre";

export const TONES: Record<Tone, { label: string; Icon: LucideIcon }> = {
  pdf: { label: "PDF", Icon: BookOpen },
  audio: { label: "Audio", Icon: Headphones },
  video: { label: "Video", Icon: Clapperboard },
  anki: { label: "Anki", Icon: Layers },
  libre: { label: "Libre", Icon: Feather },
};

/** Ids (como texto, igual que en los enlaces) de las listas cuyo contenido es video. */
export async function videoListIds(db: Db): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const c of await listCollections(db)) {
    const [first] = await collectionItems(db, c.id);
    if (first?.kind === "video_local") ids.add(String(c.id));
  }
  return ids;
}

export function toneOfLink(kind: LinkKind | null, target: string | null = null, videoLists?: Set<string>): Tone {
  if (kind === "playlist" && target && videoLists?.has(target)) return "video";
  switch (kind) {
    case "pdf":
    case "video":
    case "anki":
      return kind;
    case "audio":
    case "playlist":
      return "audio";
    default:
      return "libre";
  }
}

export function toneOfMedia(kind: MediaKind): Tone {
  return kind === "pdf" ? "pdf" : kind === "audio_local" ? "audio" : "video";
}

export function toneOfActivity(a: "pdf" | "video" | "audio" | "anki" | "custom" | null): Tone {
  return a === null || a === "custom" ? "libre" : a;
}
