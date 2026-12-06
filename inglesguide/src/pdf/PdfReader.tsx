import { useEffect, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { RenderTask } from "pdfjs-dist";
import { getDb } from "../db";
import { MissingFile } from "../library/MissingFile";
import { markIfMissing } from "../library/libraryActions";
import { getMedia, setProgress, type MediaItem } from "../library/libraryRepo";
import { startPage } from "./startPage";
import { usePdfDocument } from "./usePdfDocument";

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.1;

export function PdfReader({ mediaId, page }: { mediaId: number; page: "last" | number }) {
  const [item, setItem] = useState<MediaItem | null | undefined>(undefined);
  const { doc, error } = usePdfDocument(item && !item.is_missing ? convertFileSrc(item.path) : null);
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null);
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

  if (item === undefined) return <p>Cargando…</p>;
  if (item === null) return <p role="alert">Este PDF ya no está en la biblioteca (#{mediaId}).</p>;
  if (item.is_missing) return <MissingFile item={item} onRelocated={load} />;

  return (
    <section className="pdf">
      <div className="toolbar">
        <strong>{item.title}</strong>
        <button onClick={() => go(current - 1)} disabled={current <= 1}>Anterior</button>
        <label>
          Página{" "}
          <input type="number" min={1} max={total} value={current} onChange={(e) => go(Number(e.target.value))} style={{ width: "4em" }} />
        </label>
        <span>de {total || "…"}</span>
        <button onClick={() => go(current + 1)} disabled={current >= total}>Siguiente</button>
        <button onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(1)))} aria-label="Alejar">−</button>
        <span>{Math.round(zoom * 100)} %</span>
        <button onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(1)))} aria-label="Acercar">+</button>
      </div>
      {error ? <p role="alert">No se pudo abrir el PDF: {error}</p> : <div className="pdf-page"><canvas ref={canvas} /></div>}
    </section>
  );
}
