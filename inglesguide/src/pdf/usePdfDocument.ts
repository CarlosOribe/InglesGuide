import { useEffect, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** Carga el PDF una sola vez por url y lo destruye al cambiar de libro o desmontar. */
export function usePdfDocument(url: string | null): { doc: PDFDocumentProxy | null; error: string | null } {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDoc(null);
    setError(null);
    if (!url) return;
    let cancelled = false;
    const task = getDocument({ url });
    task.promise.then(
      (d) => {
        if (!cancelled) setDoc(d);
      },
      (e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      cancelled = true;
      task.destroy(); // libera documento y worker, también si aún estaba cargando
    };
  }, [url]);

  return { doc, error };
}
