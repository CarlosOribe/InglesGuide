import { isPdfShelf, type Collection, type MediaItem } from "../library/libraryRepo";

export interface LinkSuggestion {
  label: string;
  insert: string;
}

const MAX = 20;
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const MEDIA_LINK: Record<MediaItem["kind"], ((m: MediaItem) => LinkSuggestion) | null> = {
  pdf: (m) => ({ label: `PDF · ${m.title}`, insert: `@pdf:${m.id}#last` }),
  video_local: (m) => ({ label: `Video · ${m.title}`, insert: `@video:${m.id}` }),
  audio_local: (m) => ({ label: `Audio · ${m.title}`, insert: `@audio:${m.id}` }),
  youtube: (m) => ({ label: `Video · ${m.title}`, insert: `@video:${m.id}` }),
};

/** `decks`: mazos de Anki (vía AnkiConnect); van siempre entre comillas porque suelen tener espacios. */
export function suggestLinks(query: string, media: MediaItem[], collections: Collection[], decks: string[] = []): LinkSuggestion[] {
  if (!query.startsWith("@")) return [];
  const q = norm(query.slice(1));
  const all: LinkSuggestion[] = [
    { label: "Libre (sin recurso)", insert: "@libre" },
    { label: "Sección · PDFs", insert: "@seccion:pdfs" },
    { label: "Sección · Videos y audios", insert: "@seccion:videos" },
    ...collections.map((c) => ({ label: `Lista · ${c.name}${isPdfShelf(c) ? " (PDFs)" : ""}`, insert: `@playlist:${c.id}` })),
    ...media.flatMap((m) => MEDIA_LINK[m.kind]?.(m) ?? []),
    ...decks.filter((d) => !d.includes('"')).map((d) => ({ label: `Anki · ${d}`, insert: `@anki:"${d}"` })),
  ];
  return all.filter((s) => norm(s.label).includes(q) || s.insert.slice(1).startsWith(q)).slice(0, MAX);
}
