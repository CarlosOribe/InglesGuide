import type { Db } from "../db/db";
import { collectionItems, findMediaByTitle, getMedia, isPdfShelf, listCollections, type MediaItem } from "../library/libraryRepo";
import type { View } from "../nav/navStore";
import type { StudyLink } from "../routine/parseRoutine";
import { fmtClock } from "../ui/format";

export interface CoverInfo {
  /** Nombre del recurso enlazado (libro, lista, mazo…), o null si no hay. */
  resource: string | null;
  /** Progreso a escala grande: "p. 29" de "120", "3:14" de "22:00", "ep2" de "2 de 12". */
  progress: { value: string; of: string | null; ratio: number | null } | null;
  /** Texto del botón principal. */
  verb: string;
  missing: boolean;
  /** Quitado de la biblioteca ("Quitar carpeta"): sus datos siguen, el archivo no se abre. */
  removed: boolean;
  note: string | null;
  /** Adónde lleva el botón cuando no basta con el enlace (estante de PDFs → el libro que sigue). */
  target?: View;
  /** Archivo o enlace del que sale la portada (primera página, cuadro, carátula o miniatura). */
  art?: string;
}

const base: CoverInfo = { resource: null, progress: null, verb: "Empezar", missing: false, removed: false, note: null };
const GONE = "Este recurso ya no está en la biblioteca.";
const toId = (s: string | null) => (s && /^\d+$/.test(s) ? Number(s) : null);

function mediaProgress(m: MediaItem): CoverInfo["progress"] {
  if (m.last_position <= 0) return null;
  const ratio = m.total_units ? Math.min(1, m.last_position / m.total_units) : null;
  if (m.kind === "pdf") return { value: `p. ${Math.round(m.last_position)}`, of: m.total_units ? String(m.total_units) : null, ratio };
  return { value: fmtClock(m.last_position), of: m.total_units ? fmtClock(m.total_units) : null, ratio };
}

/** Lo que muestra la "tapa" de una tarea: qué recurso abre, por dónde va y cómo se llama la acción. */
export async function coverInfo(db: Db, link: StudyLink | null): Promise<CoverInfo> {
  if (!link || link.kind === "libre") return base;
  if (link.kind === "anki") return { ...base, resource: link.target, verb: "Abrir en Anki" };
  if (link.kind === "seccion") {
    const pdfs = link.target === "pdfs";
    const section = { ...base, resource: `Biblioteca · ${pdfs ? "PDFs" : "Videos y audios"}`, verb: "Abrir la sección" };
    if (!link.anchor) return section;
    const m = await findMediaByTitle(db, pdfs ? "pdf" : "av", link.anchor);
    if (!m) return { ...section, missing: true, note: `No encuentro "${link.anchor}" en la Biblioteca.`, target: { name: "library", kind: pdfs ? "pdf" : "av" } };
    return { ...mediaCover(m, null), target: m.kind === "pdf" ? { name: "pdf", mediaId: m.id, page: "last" } : { name: "player", mediaId: m.id } };
  }

  const id = toId(link.target);
  if (link.kind === "playlist") {
    const col = (await listCollections(db)).find((c) => c.id === id);
    if (!col) return { ...base, note: GONE };
    const items = await collectionItems(db, col.id);
    const done = items.filter((m) => m.status === "done").length;
    const nextIdx = Math.max(0, items.findIndex((m) => m.status !== "done"));
    const next = items[nextIdx];
    if (isPdfShelf(col)) {
      const book = items.find((m) => m.status !== "done") ?? items[0];
      const started = items.some((m) => m.status === "done" || m.last_position > 0);
      return {
        ...base,
        resource: col.name,
        progress: book ? { value: book.title, of: `${items.indexOf(book) + 1} de ${items.length}`, ratio: items.length ? done / items.length : null } : null,
        verb: started ? "Seguir leyendo" : "Empezar a leer",
        target: book ? { name: "pdf", mediaId: book.id, page: "last" } : undefined,
        art: book && artOf(book),
      };
    }
    const audio = next?.kind === "audio_local";
    const started = done > 0 || (next?.last_position ?? 0) > 0;
    return {
      ...base,
      resource: col.name,
      progress: next ? { value: next.title, of: `${nextIdx + 1} de ${items.length}`, ratio: items.length ? done / items.length : null } : null,
      verb: audio ? (started ? "Seguir escuchando" : "Escuchar") : started ? "Seguir viendo" : "Ver",
      art: next && artOf(next),
    };
  }

  const m = id === null ? null : await getMedia(db, id);
  if (!m) return { ...base, note: GONE };
  return mediaCover(m, link.kind === "pdf" && link.anchor && /^p\d+$/.test(link.anchor) ? Number(link.anchor.slice(1)) : null);
}

/** Tapa de un archivo de la biblioteca; `fixed`: página fija de un enlace @pdf:<id>#p<n>. */
function mediaCover(m: MediaItem, fixed: number | null): CoverInfo {
  if (m.removed) return { ...base, resource: m.title, removed: true, verb: "Ver en Biblioteca", note: "Quitado de la biblioteca: vuelve a agregar su carpeta." };
  if (m.is_missing) return { ...base, resource: m.title, missing: true, verb: "Relocalizar", note: "El archivo se movió o se borró del disco." };
  const progress = mediaProgress(m);
  const verb =
    m.kind === "pdf"
      ? fixed
        ? `Abrir en la página ${fixed}`
        : progress
          ? "Continuar leyendo"
          : "Empezar a leer"
      : m.kind === "audio_local"
        ? progress ? "Seguir escuchando" : "Escuchar"
        : progress ? "Seguir viendo" : "Ver";
  return { ...base, resource: m.title, progress, verb, art: artOf(m) };
}

const artOf = (m: MediaItem) => (m.removed || m.is_missing ? undefined : m.path);

/** De `lo` a `hi` en escala logarítmica, a 0..1: duplicar el tamaño suma siempre lo mismo al grosor. */
const logScale = (x: number, lo: number, hi: number) => Math.min(1, Math.max(0, Math.log(x / lo) / Math.log(hi / lo)));

/**
 * Grosor del lomo (0..1) según el tamaño de lo que abre la tarea: páginas del PDF (10 a 500), duración
 * (1 min a 3 h) o elementos de una lista (2 a 100). null: sin tamaño (Anki, libre, sección, YouTube…).
 * Si el archivo nunca se abrió, `extent` lo mide (pdfinfo/ffprobe) y queda guardado.
 */
export async function thickness(db: Db, link: StudyLink | null, extent: (path: string) => Promise<number | null>): Promise<number | null> {
  if (!link) return null;
  if (link.kind === "playlist") {
    const id = toId(link.target);
    if (id === null) return null;
    const n = (await collectionItems(db, id)).length;
    return n ? logScale(n, 2, 100) : null;
  }
  let m: MediaItem | null = null;
  if (link.kind === "seccion" && link.anchor) m = await findMediaByTitle(db, link.target === "pdfs" ? "pdf" : "av", link.anchor);
  else if (link.kind === "pdf" || link.kind === "video" || link.kind === "audio") {
    const id = toId(link.target);
    m = id === null ? null : await getMedia(db, id);
  }
  if (!m || m.removed || m.kind === "youtube") return null;
  let total = m.total_units;
  if (!total && !m.is_missing) {
    total = await extent(m.path).catch(() => null);
    if (total) await db.execute("UPDATE media_items SET total_units = ? WHERE id = ? AND (total_units IS NULL OR total_units = 0)", [total, m.id]);
  }
  if (!total) return null;
  return m.kind === "pdf" ? logScale(total, 10, 500) : logScale(total, 60, 3 * 3600);
}
