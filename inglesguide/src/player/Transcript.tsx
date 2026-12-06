import { memo, useEffect, useRef } from "react";
import { NotebookPen, Repeat } from "lucide-react";
import { fmtClock } from "../ui/format";
import { usePlayer } from "./playerStore";
import { cueAt, type Cue } from "./subtitles";

export interface CueActions {
  onJump(i: number): void;
  onRepeat(i: number): void;
  onToNotes(i: number): void;
}

function CueButtons({ i, actions }: { i: number; actions: CueActions }) {
  return (
    <span className="cue-actions">
      <button className="btn ghost icon" aria-label="Repetir" title="Repetir esta frase en bucle (R)" onClick={() => actions.onRepeat(i)}>
        <Repeat aria-hidden />
      </button>
      <button className="btn ghost icon" aria-label="A notas" title="Copiar la frase a tus notas con su marca" onClick={() => actions.onToNotes(i)}>
        <NotebookPen aria-hidden />
      </button>
    </span>
  );
}

/** La frase que suena, grande, con sus acciones. */
export function SubLine({ cues, actions }: { cues: Cue[]; actions: CueActions }) {
  const i = usePlayer((s) => cueAt(cues, s.activeMediaTimeSec));
  return (
    <div className="sub-box">
      <p className="sub-line">{i >= 0 ? cues[i].text : " "}</p>
      {i >= 0 && <CueButtons i={i} actions={actions} />}
    </div>
  );
}

/** Transcripción completa que sigue al audio; solo se re-renderiza cuando cambia la frase activa. */
export function Transcript({ cues, hidden, actions }: { cues: Cue[]; hidden: boolean; actions: CueActions }) {
  const active = usePlayer((s) => cueAt(cues, s.activeMediaTimeSec));
  return (
    <section className="notes-panel transcript" aria-label="Transcripción">
      <header className="notes-head">
        <h2>Transcripción</h2>
      </header>
      {hidden ? (
        <p className="muted">Subtítulos ocultos. Pulsa S o «Mostrar subtítulos» para verlos.</p>
      ) : (
        <CueList cues={cues} active={active} actions={actions} />
      )}
    </section>
  );
}

const USER_SCROLL_MS = 3000;

const CueList = memo(
  function CueList({ cues, active, actions }: { cues: Cue[]; active: number; actions: CueActions }) {
    const list = useRef<HTMLOListElement>(null);
    const userScrolled = useRef(0);
    useEffect(() => {
      if (active < 0 || Date.now() - userScrolled.current < USER_SCROLL_MS) return;
      list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
    }, [active]);
    const touch = () => (userScrolled.current = Date.now());
    return (
      <ol className="cues" ref={list} onWheel={touch} onTouchMove={touch}>
        {cues.map((c, i) => (
          <li key={i} data-i={i} className={i === active ? "is-active" : undefined}>
            <button className="cue-text" onClick={() => actions.onJump(i)}>
              <time>{fmtClock(c.start)}</time> {c.text}
            </button>
            <CueButtons i={i} actions={actions} />
          </li>
        ))}
      </ol>
    );
  },
  // Las acciones leen refs del reproductor: no hace falta re-renderizar si solo cambian de identidad.
  (a, b) => a.cues === b.cues && a.active === b.active,
);
