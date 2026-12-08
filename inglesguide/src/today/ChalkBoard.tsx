import { TriangleAlert } from "lucide-react";
import { TONES, type Tone } from "../ui/activity";
import { fmtMinutes } from "../ui/format";
import type { DailyEntry } from "../routine/routineRepo";
import type { CoverInfo } from "./coverInfo";

/** Diseño «Pizarra de aula»: Hoy como la lista escrita en la pizarra. Mismos datos y acciones que el estante. */

/** Por hora; lo que no tiene hora, al final. Estable. */
export function chalkOrder<T extends { time: string | null }>(items: T[]): T[] {
  return items.map((x, i) => ({ x, i })).sort((p, q) => (p.x.time ?? "99").localeCompare(q.x.time ?? "99") || p.i - q.i).map(({ x }) => x);
}

export function ChalkBoard({ entries, selectedId, toneOf, label, info, activeId, onSelect, onToggle, onStart }: {
  entries: DailyEntry[];
  selectedId: number | null;
  toneOf: (e: DailyEntry) => Tone;
  label: string;
  /** Datos de la tarea encerrada. */
  info: CoverInfo | null;
  activeId: number | null;
  onSelect: (e: DailyEntry) => void;
  onToggle: (e: DailyEntry) => void;
  onStart: (e: DailyEntry) => void;
}) {
  return (
    <ol className="chalk-list" aria-label={label}>
      {chalkOrder(entries).map((e, i) => {
        const tone = toneOf(e);
        const open = e.id === selectedId;
        return (
          <li key={e.id} className={`chalk-item tone-${tone}${e.completed ? " is-done" : ""}${open ? " is-open" : ""}`} aria-current={open ? "true" : undefined}>
            <span className="chalk-num">{i + 1}.</span>
            <input className="chalk-check" type="checkbox" checked={!!e.completed} onChange={() => onToggle(e)} aria-label={e.title} />
            {open ? (
              <OpenItem entry={e} tone={tone} info={info} active={activeId === e.id} onStart={() => onStart(e)} />
            ) : (
              <button className="chalk-open" onClick={() => onSelect(e)}>
                <span className="chalk-title">{e.title}</span>
                <span className="chalk-time">{e.time ?? TONES[tone].label}</span>
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** La tarea encerrada en tiza amarilla: avance grande y el botón para seguir. */
function OpenItem({ entry, tone, info, active, onStart }: { entry: DailyEntry; tone: Tone; info: CoverInfo | null; active: boolean; onStart: () => void }) {
  const { Icon, label } = TONES[tone];
  const p = info?.progress;
  return (
    <article className="chalk-body" aria-labelledby={`chalk-${entry.id}`}>
      <h3 id={`chalk-${entry.id}`}>{entry.title}</h3>
      <p className="chalk-meta">
        <Icon aria-hidden /> {label}
        {entry.time && <> · {entry.time}</>}
        {info?.resource && <> · {info.resource}</>}
      </p>
      {p && (
        <p className="chalk-progress">
          <b>{p.value}</b>
          {p.of && <span> / {p.of}</span>}
        </p>
      )}
      {info?.note && (
        <p className={`chalk-note${info.missing ? " is-warn" : ""}`}>
          {info.missing && <TriangleAlert aria-hidden />} {info.note}
        </p>
      )}
      <div className="chalk-actions">
        <button className="btn lg chalk-go" onClick={onStart}>
          {active ? "Volver al recurso" : (info?.verb ?? "Empezar")}
        </button>
        {entry.seconds_spent > 0 && <span className="chalk-spent">{fmtMinutes(entry.seconds_spent)} hoy</span>}
      </div>
    </article>
  );
}
