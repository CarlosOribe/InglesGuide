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

/** Tono de cada lista (id como texto, igual que en los enlaces), según su primer ítem. */
export async function listTones(db: Db): Promise<Map<string, Tone>> {
  const tones = new Map<string, Tone>();
  for (const c of await listCollections(db)) {
    const [first] = await collectionItems(db, c.id);
    if (first) tones.set(String(c.id), toneOfMedia(first.kind));
  }
  return tones;
}

export function toneOfLink(kind: LinkKind | null, target: string | null = null, tones?: Map<string, Tone>): Tone {
  switch (kind) {
    case "pdf":
    case "video":
    case "anki":
      return kind;
    case "audio":
      return "audio";
    case "playlist":
      return (target && tones?.get(target)) || "audio";
    case "seccion":
      return target === "pdfs" ? "pdf" : target === "videos" ? "audio" : "libre";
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
