import "./annotations.css";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getDb } from "../db";
import {
  createAnnotation, deleteAnnotation, listAnnotations, restoreAnnotation, updateAnnotation,
  type AnnColor, type Annotation, type Rect,
} from "./annotationsRepo";
import { pct, rectFromDrag, TEXT_SIZE, toNorm } from "./geometry";
import { isTyping, type Tool, type UndoStack } from "./useAnnotationTools";
import { registerFlusher } from "../notes/pendingSaves";

interface Props {
  mediaId: number;
  page: number;
  size: { w: number; h: number };
  tool: Tool;
  color: Exclude<AnnColor, "ink">;
  hideAnswers: boolean;
  undo: UndoStack;
  /** Lleva el lector a otra página (al deshacer algo hecho allí). */
  onGoPage?: (page: number) => void;
}

/** Cuadro de texto todavía no guardado (id negativo). */
type Draft = Annotation & { draft: true };
type Item = Annotation | Draft;
type Drag =
  | { kind: "new-hl"; from: { x: number; y: number }; to: { x: number; y: number } }
  | { kind: "move"; id: number; from: { x: number; y: number }; orig: Rect; moved: boolean };

const isDraft = (a: Item): a is Draft => "draft" in a;
let nextDraftId = -1;

/** Capa sobre la página del PDF: respuestas escritas y resaltados, en coordenadas 0..1 de la página. */
export function AnnotationLayer({ mediaId, page, size, tool, color, hideAnswers, undo, onGoPage }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  // Texto vigente de cada cuadro, para guardar aunque el cuadro se desmonte sin blur (cambio de página).
  const texts = useRef(new Map<number, string>());
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  // Ids creados desde que empezó la última carga: la consulta en vuelo todavía no los ve.
  const fresh = useRef(new Set<number>());

  const reload = useCallback(async () => {
    fresh.current = new Set();
    const saved = await listAnnotations(getDb(), mediaId, page);
    const ids = new Set(saved.map((a) => a.id));
    // Lo creado mientras se cargaba la página (borradores o recién guardados) no debe desaparecer.
    setItems((xs) => [
      ...saved,
      ...xs.filter((a) => a.page === page && a.media_id === mediaId && !ids.has(a.id) && (isDraft(a) || fresh.current.has(a.id))),
    ]);
  }, [mediaId, page]);

  /** Guarda (o descarta si quedó en blanco) un cuadro de texto. */
  const commitText = useCallback(
    async (a: Item, el?: HTMLTextAreaElement | null) => {
      const text = (texts.current.get(a.id) ?? a.text ?? "").trim();
      texts.current.delete(a.id);
      const db = getDb();
      const rect: Rect = el ? measured(a.rects[0], el, sizeRef.current) : a.rects[0];
      if (!text) {
        if (!isDraft(a)) {
          await deleteAnnotation(db, a.id);
          undo.push({ undo: async () => restoreAnnotation(db, a), page: a.page });
        }
        return null;
      }
      if (isDraft(a)) {
        const { draft: _, id: __, ...rest } = a;
        const saved = await createAnnotation(db, { ...rest, text, rects: [rect] });
        fresh.current.add(saved.id);
        undo.push({ undo: async () => deleteAnnotation(db, saved.id), page: a.page });
        return saved;
      }
      if (text !== a.text || rect.some((v, i) => v !== a.rects[0][i])) await updateAnnotation(db, a.id, { text, rects: [rect] });
      return { ...a, text, rects: [rect] };
    },
    [undo],
  );

  /** Guarda los cuadros con texto sin confirmar (cambio de página, desmontaje, cierre de la ventana). */
  const commitPending = useCallback(async () => {
    const pending = itemsRef.current.filter((a) => a.kind === "text" && texts.current.has(a.id));
    for (const a of pending) {
      const saved = await commitText(a);
      setItems((xs) => (saved ? xs.map((x) => (x.id === a.id ? saved : x)) : xs.filter((x) => x.id !== a.id)));
    }
  }, [commitText]);

  useEffect(() => registerFlusher(commitPending), [commitPending]);

  useEffect(() => {
    setSelected(null);
    setItems([]);
    reload();
    // Lo que se estaba escribiendo se guarda en la página donde se escribió.
    return () => void commitPending().catch(console.error);
  }, [reload, commitPending]);

  const point = (e: React.PointerEvent) => {
    const r = layer.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function onLayerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    const p = point(e);
    setSelected(null);
    if (tool === "text") {
      e.preventDefault();
      const draft: Draft = {
        draft: true, id: nextDraftId--, media_id: mediaId, page, kind: "text", text: "", color: "ink",
        rects: [toNorm({ x: p.x, y: p.y, w: 0, h: 0 }, size)],
      };
      setItems((xs) => [...xs, draft]);
    } else if (tool === "highlight") {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDrag({ kind: "new-hl", from: p, to: p });
    }
  }

  function onItemDown(e: React.PointerEvent, a: Item) {
    if (tool !== "read" || e.button !== 0) return;
    e.stopPropagation();
    layer.current?.setPointerCapture?.(e.pointerId);
    setDrag({ kind: "move", id: a.id, from: point(e), orig: a.rects[0], moved: false });
  }

  function onMove(e: React.PointerEvent) {
    if (!drag) return;
    const p = point(e);
    if (drag.kind === "new-hl") return setDrag({ ...drag, to: p });
    const [x, y, w, h] = drag.orig;
    const dx = (p.x - drag.from.x) / size.w;
    const dy = (p.y - drag.from.y) / size.h;
    if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 3) return;
    const next: Rect = [Math.min(1 - w, Math.max(0, x + dx)), Math.min(1 - h, Math.max(0, y + dy)), w, h];
    setDrag({ ...drag, moved: true });
    setItems((xs) => xs.map((a) => (a.id === drag.id ? { ...a, rects: [next] } : a)));
  }

  async function onUp(e: React.PointerEvent) {
    if (!drag) return;
    setDrag(null);
    const db = getDb();
    if (drag.kind === "new-hl") {
      const rect = rectFromDrag(drag.from, point(e), size);
      if (!rect) return;
      const saved = await createAnnotation(db, { media_id: mediaId, page, kind: "highlight", rects: [rect], text: null, color });
      fresh.current.add(saved.id);
      undo.push({ undo: async () => deleteAnnotation(db, saved.id), page });
      setItems((xs) => [...xs, saved]);
      return;
    }
    if (!drag.moved) return setSelected(drag.id);
    const a = itemsRef.current.find((x) => x.id === drag.id);
    if (!a || isDraft(a)) return;
    await updateAnnotation(db, a.id, { rects: a.rects });
    const orig = drag.orig;
    undo.push({ undo: async () => updateAnnotation(db, a.id, { rects: [orig] }), page });
    setSelected(a.id);
  }

  // Supr borra lo seleccionado; Ctrl+Z deshace. Nunca mientras se escribe.
  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        const done = await undo.pop();
        if (!done) return;
        if (done.page !== undefined && done.page !== page && onGoPage) onGoPage(done.page);
        else await reload();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected !== null && !e.repeat) {
        const a = itemsRef.current.find((x) => x.id === selected);
        if (!a || isDraft(a)) return;
        const db = getDb();
        await deleteAnnotation(db, a.id);
        undo.push({ undo: async () => restoreAnnotation(db, a), page });
        setSelected(null);
        setItems((xs) => xs.filter((x) => x.id !== a.id));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, undo, reload, page, onGoPage]);

  const preview = drag?.kind === "new-hl" ? rectFromDrag(drag.from, drag.to, size) : null;

  return (
    <div
      ref={layer}
      className={`ann-layer tool-${tool}`}
      role="group"
      aria-label={`Anotaciones de la página ${page}`}
      style={{ "--page-h": `${size.h}px`, "--text-size": TEXT_SIZE } as React.CSSProperties}
      onPointerDown={onLayerDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
    >
      {items.map((a) =>
        a.kind === "highlight" ? (
          <div
            key={a.id}
            data-testid={`ann-${a.id}`}
            className={`ann-hl hl-${a.color}${selected === a.id ? " is-selected" : ""}`}
            style={pct(a.rects[0])}
            onPointerDown={(e) => onItemDown(e, a)}
          />
        ) : hideAnswers ? null : (
          <TextBox
            key={a.id}
            a={a}
            selected={selected === a.id}
            canMove={tool === "read"}
            pageW={size.w}
            onGrip={(e) => onItemDown(e, a)}
            onText={(t) => texts.current.set(a.id, t)}
            onDone={async (el) => {
              const saved = await commitText(a, el);
              setItems((xs) => (saved ? xs.map((x) => (x.id === a.id ? saved : x)) : xs.filter((x) => x.id !== a.id)));
            }}
          />
        ),
      )}
      {preview && <div className={`ann-hl hl-${color} is-preview`} style={pct(preview)} />}
    </div>
  );
}

function TextBox({ a, selected, canMove, pageW, onGrip, onText, onDone }: {
  a: Item; selected: boolean; canMove: boolean; pageW: number;
  onGrip: (e: React.PointerEvent) => void; onText: (t: string) => void; onDone: (el: HTMLTextAreaElement) => void;
}) {
  const [value, setValue] = useState(a.text ?? "");
  const ref = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLSpanElement>(null);
  const maxW = (1 - a.rects[0][0]) * pageW;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    document.fonts?.ready.then(() => setFontsReady(true));
  }, []);

  // Crece con el texto hasta el borde de la página y luego hace salto de línea.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // El ancho natural se mide en un span espejo (el scrollWidth del textarea no es fiable sin ajuste de línea).
    const natural = (mirror.current?.offsetWidth ?? 0) + el.offsetWidth - el.clientWidth + 2;
    el.style.width = `${Math.min(maxW, natural)}px`;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, maxW, fontsReady]);

  return (
    <div className={`ann-text${selected ? " is-selected" : ""}`} style={{ left: pct(a.rects[0]).left, top: pct(a.rects[0]).top }}>
      {canMove && <span className="ann-grip" aria-hidden onPointerDown={onGrip} title="Arrastra para mover; Supr para borrar" />}
      <span ref={mirror} className="ann-mirror" aria-hidden>
        {value || " "}
      </span>
      <textarea
        ref={ref}
        aria-label="Respuesta"
        rows={1}
        spellCheck={false}
        autoFocus={isDraft(a)}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onText(e.target.value);
        }}
        onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
        onBlur={(e) => onDone(e.currentTarget)}
      />
    </div>
  );
}

/** Caja visible del cuadro, en 0..1; si el DOM no tiene medidas (tests), conserva un tamaño mínimo. */
function measured(r: Rect, el: HTMLTextAreaElement, size: { w: number; h: number }): Rect {
  const w = el.offsetWidth || size.w * 0.2;
  const h = el.offsetHeight || size.h * TEXT_SIZE * 1.4;
  return toNorm({ x: r[0] * size.w, y: r[1] * size.h, w, h }, size);
}
