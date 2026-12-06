import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, Highlighter, MousePointer2, Type } from "lucide-react";
import type { AnnColor } from "./annotationsRepo";

export type Tool = "read" | "text" | "highlight";
export type HighlightColor = Exclude<AnnColor, "ink">;

export interface UndoEntry {
  undo: () => Promise<void>;
  /** Página donde ocurrió la acción, para llevar al usuario allí al deshacerla. */
  page?: number;
}

export interface UndoStack {
  push(entry: UndoEntry): void;
  /** Deshace la última acción y la devuelve; null si no había nada. */
  pop(): Promise<UndoEntry | null>;
  clear(): void;
}

export const HIGHLIGHT_COLORS: { id: HighlightColor; label: string }[] = [
  { id: "yellow", label: "Amarillo" },
  { id: "green", label: "Verde" },
  { id: "pink", label: "Rosa" },
  { id: "blue", label: "Azul" },
];

export const isTyping = (t: EventTarget | null) => t instanceof Element && !!t.closest("input, textarea, select, [contenteditable]");

export function useAnnotationTools() {
  const [tool, setTool] = useState<Tool>("read");
  const [color, setColor] = useState<HighlightColor>("yellow");
  const [hideAnswers, setHideAnswers] = useState(false);
  const stack = useRef<UndoEntry[]>([]);

  const undo = useMemo<UndoStack>(
    () => ({
      push: (e) => void stack.current.push(e),
      pop: async () => {
        const e = stack.current.pop();
        if (!e) return null;
        await e.undo();
        return e;
      },
      clear: () => void (stack.current = []),
    }),
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const next = ({ v: "read", t: "text", h: "highlight" } as const)[e.key.toLowerCase() as "v" | "t" | "h"];
      if (next) setTool(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return { tool, setTool, color, setColor, hideAnswers, setHideAnswers, undo };
}

export type AnnotationTools = ReturnType<typeof useAnnotationTools>;

const TOOLS: { id: Tool; label: string; key: string; Icon: typeof Type }[] = [
  { id: "read", label: "Leer", key: "V", Icon: MousePointer2 },
  { id: "text", label: "Texto", key: "T", Icon: Type },
  { id: "highlight", label: "Resaltar", key: "H", Icon: Highlighter },
];

export function AnnotationToolbar({ tools }: { tools: AnnotationTools }) {
  return (
    <div className="ann-tools" role="group" aria-label="Herramientas">
      <div className="ann-modes">
        {TOOLS.map(({ id, label, key, Icon }) => (
          <button key={id} className="btn ghost ann-mode" aria-pressed={tools.tool === id} title={`${label} (${key})`} onClick={() => tools.setTool(id)}>
            <Icon aria-hidden /> <span>{label}</span>
          </button>
        ))}
      </div>
      {tools.tool === "highlight" && (
        <div className="ann-colors" role="radiogroup" aria-label="Color del resaltado">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={tools.color === c.id}
              aria-label={c.label}
              className={`ann-swatch hl-${c.id}`}
              onClick={() => tools.setColor(c.id)}
            />
          ))}
        </div>
      )}
      <button className="btn ghost icon" aria-pressed={tools.hideAnswers} aria-label="Ocultar respuestas" title="Ocultar respuestas" onClick={() => tools.setHideAnswers(!tools.hideAnswers)}>
        {tools.hideAnswers ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </button>
    </div>
  );
}
