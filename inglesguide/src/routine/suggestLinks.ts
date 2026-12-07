import { isPdfShelf, type Collection, type MediaItem } from "../library/libraryRepo";

export interface LinkSuggestion {
  label: string;
  insert: string;
}

const MAX = 20;
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const LABEL: Record<MediaItem["kind"], string> = { pdf: "PDF", video_local: "Video", audio_local: "Audio", youtube: "Video" };
const ID_LINK: Record<MediaItem["kind"], (m: MediaItem) => string> = {
  pdf: (m) => `@pdf:${m.id}#last`,
  video_local: (m) => `@video:${m.id}`,
  audio_local: (m) => `@audio:${m.id}`,
  youtube: (m) => `@video:${m.id}`,
};
const sectionOf = (m: MediaItem) => (m.kind === "pdf" ? "pdfs" : "videos");

/** Por nombre (@seccion:pdfs:"Título"); un título con comillas no cabe en esa forma y va por número. */
const mediaLink = (m: MediaItem): LinkSuggestion => ({
  label: `${LABEL[m.kind]} · ${m.title}`,
  insert: m.title.includes('"') ? ID_LINK[m.kind](m) : `@seccion:${sectionOf(m)}:"${m.title}"`,
});

const SECTIONS: LinkSuggestion[] = [
  { label: "Sección · PDFs", insert: "@seccion:pdfs" },
  { label: "Sección · Videos y audios", insert: "@seccion:videos" },
];

/** `decks`: mazos de Anki (vía AnkiConnect); van siempre entre comillas porque suelen tener espacios. */
export function suggestLinks(query: string, media: MediaItem[], collections: Collection[], decks: string[] = []): LinkSuggestion[] {
  if (!query.startsWith("@")) return [];
  const q = norm(query.slice(1));
  // Paso 3: @seccion:pdfs:"gimn → solo los recursos de esa sección, filtrados por título.
  const inSection = /^seccion:(pdfs|videos):"?([^"]*)$/.exec(q);
  if (inSection) {
    const [, section, name] = inSection;
    return media.filter((m) => sectionOf(m) === section && norm(m.title).includes(name)).map(mediaLink).slice(0, MAX);
  }
  // Paso 2: @seccion o @seccion:pd → solo las dos secciones.
  if (q.startsWith("seccion")) return SECTIONS.filter((s) => s.insert.slice(1).startsWith(q));
  const all: LinkSuggestion[] = [
    { label: "Libre (sin recurso)", insert: "@libre" },
    ...SECTIONS,
    ...collections.map((c) => ({ label: `Lista · ${c.name}${isPdfShelf(c) ? " (PDFs)" : ""}`, insert: `@playlist:${c.id}` })),
    ...media.map(mediaLink),
    ...decks.filter((d) => !d.includes('"')).map((d) => ({ label: `Anki · ${d}`, insert: `@anki:"${d}"` })),
  ];
  return all.filter((s) => norm(s.label).includes(q) || s.insert.slice(1).startsWith(q)).slice(0, MAX);
}
