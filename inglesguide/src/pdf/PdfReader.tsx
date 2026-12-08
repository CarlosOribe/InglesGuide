import "./pdf.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Coffee, LoaderCircle, Moon, NotebookPen, Sun, TriangleAlert, ZoomIn, ZoomOut } from "lucide-react";
import { PAPERS, setPaper, useAppearance, type Paper } from "../settings/appearance";
import { NotesPanel } from "../notes/NotesPanel";
import { noteKeyFor } from "../notes/notesRepo";
import { useNotesPanel } from "../notes/useNotesPanel";
import { useNav } from "../nav/navStore";
import { mediaSrc } from "../lib/localMedia";
import type { RenderTask } from "pdfjs-dist";
import { getDb } from "../db";
import { MissingFile } from "../library/MissingFile";
import { RemovedResource } from "../library/RemovedResource";
import { markIfMissing } from "../library/libraryActions";
import { getMedia, setProgress, type MediaItem } from "../library/libraryRepo";
import { startPage } from "./startPage";
import { usePdfDocument } from "./usePdfDocument";
import { AnnotationLayer } from "./AnnotationLayer";
import { AnnotationToolbar, useAnnotationTools } from "./useAnnotationTools";

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.1;

export function PdfReader({ mediaId, page }: { mediaId: number; page: "last" | number }) {
  const [item, setItem] = useState<MediaItem | null | undefined>(undefined);
  const { doc, error } = usePdfDocument(item && !item.is_missing && !item.removed ? mediaSrc(item.path) : null);
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [pageSize, setPageSize] = useState<{ w: number; h: number } | null>(null);
  // El componente se monta de nuevo por cada PDF (key=mediaId), así que la pila de deshacer es por documento.
  const tools = useAnnotationTools();
  const notes = useNotesPanel();
  const canvas = useRef<HTMLCanvasElement>(null);
  const paper = useAppearance((s) => s.paper);
  const renderTask = useRef<RenderTask | null>(null);

  const load = () => getMedia(getDb(), mediaId).then(setItem);
  useEffect(() => {
    load();
  }, [mediaId]);

  // Si el PDF no abre porque se movió, mostrar la opción de relocalizar en lugar del error crudo.
  useEffect(() => {
    if (error) markIfMissing(getDb(), mediaId).then((gone) => {
        if (gone) load();
      });
  }, [error]);

  // Página inicial una vez que se conoce el total.
  useEffect(() => {
    if (doc && item) setCurrent(startPage(page, item.last_position, doc.numPages));
  }, [doc]);

  useEffect(() => {
    if (!doc || !canvas.current) return;
    let alive = true;
    (async () => {
      const p = await doc.getPage(current);
      if (!alive) return;
      const ratio = window.devicePixelRatio || 1;
      const viewport = p.getViewport({ scale: zoom * ratio });
      const el = canvas.current!;
      el.width = viewport.width;
      el.height = viewport.height;
      el.style.width = `${viewport.width / ratio}px`;
      el.style.height = `${viewport.height / ratio}px`;
      setPageSize({ w: viewport.width / ratio, h: viewport.height / ratio });
      renderTask.current?.cancel();
      const task = p.render({ canvas: el, viewport });
      renderTask.current = task;
      await task.promise.catch((e: Error) => {
        if (e.name !== "RenderingCancelledException") throw e;
      });
    })();
    return () => {
      alive = false;
      renderTask.current?.cancel();
    };
  }, [doc, current, zoom]);

  // Guarda la última página leída (con debounce) para abrir con #last.
  useEffect(() => {
    if (!doc) return;
    const id = setTimeout(() => setProgress(getDb(), mediaId, current, doc.numPages), 500);
    return () => clearTimeout(id);
  }, [doc, current]);

  const total = doc?.numPages ?? 0;
  const go = (n: number) => setCurrent(Math.min(Math.max(1, n), total || 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") setCurrent((c) => Math.min(c + 1, total || 1));
      if (e.key === "ArrowLeft" || e.key === "PageUp") setCurrent((c) => Math.max(c - 1, 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  if (item === undefined) return <Loading />;
  if (item === null) return <Gone mediaId={mediaId} />;
  if (item.removed) return <section className="page narrow"><RemovedResource item={item} /></section>;
  if (item.is_missing) return <section className="page narrow"><MissingFile item={item} onRelocated={load} /></section>;

  return (
    <section className="reader tone-pdf" aria-label={`Lector: ${item.title}`}>
      <div className="reader-bar">
        <button className="btn ghost" onClick={() => useNav.getState().back()}>
          <ArrowLeft aria-hidden /> Volver
        </button>
        <h1 className="reader-title">{item.title}</h1>
        <div className="reader-pages">
          <button className="btn icon" onClick={() => go(current - 1)} disabled={current <= 1} aria-label="Anterior">
            <ChevronLeft aria-hidden />
          </button>
          <label className="page-field">
            <span className="sr-only">Página</span>
            <input className="input" type="number" min={1} max={total} value={current} onChange={(e) => go(Number(e.target.value))} />
            <span className="muted">/ {total || "…"}</span>
          </label>
          <button className="btn icon" onClick={() => go(current + 1)} disabled={current >= total} aria-label="Siguiente">
            <ChevronRight aria-hidden />
          </button>
        </div>
        <AnnotationToolbar tools={tools} />
        <div className="reader-zoom">
          <button className="btn icon ghost" onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(1)))} disabled={zoom <= ZOOM_MIN} aria-label="Alejar">
            <ZoomOut aria-hidden />
          </button>
          <span>{Math.round(zoom * 100)} %</span>
          <button className="btn icon ghost" onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(1)))} disabled={zoom >= ZOOM_MAX} aria-label="Acercar">
            <ZoomIn aria-hidden />
          </button>
        </div>
        <PaperPicker />
        <button className="btn ghost" aria-pressed={notes.open} title="Notas (Ctrl+.)" onClick={() => notes.setOpen(!notes.open)}>
          <NotebookPen aria-hidden /> Notas
        </button>
        <div className="reader-progress progress" aria-hidden>
          <i style={{ width: total ? `${(current / total) * 100}%` : 0 }} />
        </div>
      </div>
      <div className="reader-body">
      {error ? (
        <div className="page narrow">
          <div className="notice error" role="alert">
            <TriangleAlert aria-hidden />
            <h2>No se pudo abrir el PDF</h2>
            <p>{error}</p>
          </div>
        </div>
      ) : (
        <div className="pdf-page">
          {!doc && <LoaderCircle className="spin pdf-loading" aria-label="Cargando PDF" />}
          <div className="pdf-sheet" data-paper={paper}>
            <canvas ref={canvas} />
            {doc && pageSize && (
              <AnnotationLayer
                mediaId={mediaId}
                page={current}
                size={pageSize}
                tool={tools.tool}
                color={tools.color}
                hideAnswers={tools.hideAnswers}
                undo={tools.undo}
                onGoPage={go}
              />
            )}
          </div>
        </div>
      )}
      {notes.open && (
        <NotesPanel
          resourceKey={noteKeyFor(mediaId)}
          resourceTitle={item.title}
          source={{ now: () => ({ kind: "page", page: current }), jump: (s) => s.kind === "page" && go(s.page) }}
          onClose={() => notes.setOpen(false)}
        />
      )}
      </div>
    </section>
  );
}

const PAPER_ICON: Record<Paper, typeof Sun> = { normal: Sun, sepia: Coffee, noche: Moon };

/** Papel de la página: normal, sepia (cálido) o noche (oscuro). Solo cambia cómo se ve. */
function PaperPicker() {
  const paper = useAppearance((s) => s.paper);
  return (
    <div className="reader-paper" role="radiogroup" aria-label="Papel">
      {PAPERS.map(({ id, label }) => {
        const Icon = PAPER_ICON[id];
        return (
          <button key={id} className="btn icon ghost" role="radio" aria-checked={paper === id} aria-label={label} title={`Papel ${label.toLowerCase()}`} onClick={() => setPaper(getDb(), id).catch(console.error)}>
            <Icon aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

function Loading() {
  return (
    <p className="page muted loading" role="status">
      <LoaderCircle className="spin" aria-hidden /> Cargando…
    </p>
  );
}

function Gone({ mediaId }: { mediaId: number }) {
  return (
    <section className="page narrow">
      <div className="notice" role="alert">
        <TriangleAlert aria-hidden />
        <h2>Este PDF ya no está en la biblioteca</h2>
        <p>El enlace apunta al recurso #{mediaId}, que fue quitado. Corrige el enlace en tu rutina o vuelve a agregar el archivo.</p>
        <div className="actions">
          <button className="btn primary" onClick={() => useNav.getState().go({ name: "library", kind: "pdf" })}>Ir a la Biblioteca</button>
        </div>
      </div>
    </section>
  );
}
