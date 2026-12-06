import { useCallback, useEffect, useRef, useState } from "react";
import { getDb } from "../db";
import { getNote, saveNote } from "./notesRepo";
import { registerFlusher } from "./pendingSaves";

export const AUTOSAVE_MS = 800;
export const RETRY_MS = 3000;

/** Texto de una nota con autoguardado: debounce, y además al cambiar de clave, al desmontar y al cerrar. */
export function useNoteEditor(key: string) {
  const [body, setBodyState] = useState("");
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  // Hasta que carga, no se acepta texto: lo escrito antes reemplazaría la nota guardada.
  const [loaded, setLoaded] = useState(false);
  const pending = useRef<{ key: string; body: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    try {
      await saveNote(getDb(), p.key, p.body);
    } catch (e) {
      // No se pierde: vuelve a quedar pendiente (salvo que ya haya algo más nuevo) y se reintenta.
      if (!pending.current) pending.current = p;
      setStatus("error");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flush().catch(console.error), RETRY_MS);
      throw e;
    }
    // Si se siguió escribiendo durante el guardado, todavía no está todo guardado.
    if (!pending.current) setStatus("saved");
  }, []);

  useEffect(() => registerFlusher(flush), [flush]);

  useEffect(() => {
    let alive = true;
    setBodyState("");
    setLoaded(false);
    getNote(getDb(), key).then((b) => {
      if (!alive) return;
      setBodyState(b);
      setLoaded(true);
    });
    return () => {
      alive = false;
      flush().catch(console.error); // la nota saliente se guarda al cambiar de clave o desmontar
    };
  }, [key, flush]);

  const setBody = useCallback(
    (v: string) => {
      if (!loaded) return;
      setBodyState(v);
      pending.current = { key, body: v };
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flush().catch(console.error), AUTOSAVE_MS);
    },
    [key, flush, loaded],
  );

  return { body, setBody, status, flush, loaded };
}
