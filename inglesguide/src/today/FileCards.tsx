import { Check, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { TONES, type Tone } from "../ui/activity";
import { fmtMinutes } from "../ui/format";
import type { DailyEntry } from "../routine/routineRepo";
import type { CoverInfo } from "./coverInfo";
import { useRatios } from "./CassetteLabel";

/** Diseño «El fichero»: Hoy como fichas de una caja. Mismos datos y acciones que el estante. */

/** La elegida va arriba como ficha «Ahora»; el resto por hora (sin hora al final) y las hechas al fondo. */
export function fileOrder<T extends { id: number; time: string | null; completed: number }>(items: T[], selectedId: number | null): { now: T | null; rest: T[] } {
  const now = items.find((x) => x.id === selectedId) ?? null;
  const key = (x: T) => `${x.completed ? 1 : 0}${x.time ?? "99"}`;
  const rest = items.map((x, i) => ({ x, i })).filter(({ x }) => x !== now).sort((p, q) => key(p.x).localeCompare(key(q.x)) || p.i - q.i).map(({ x }) => x);
  return { now, rest };
}

const clamp = (r: number) => Math.max(0, Math.min(1, r)) * 100;

export function FileCards({ entries, selectedId, toneOf, label, isToday, info, activeId, onSelect, onToggle, onStart }: {
  entries: DailyEntry[];
  selectedId: number | null;
  toneOf: (e: DailyEntry) => Tone;
  label: string;
  /** Si se mira hoy: la ficha elegida dice «Ahora»; otro día, «Elegida». */
  isToday: boolean;
  /** Datos de la ficha en curso. */
  info: CoverInfo | null;
  activeId: number | null;
  onSelect: (e: DailyEntry) => void;
  onToggle: (e: DailyEntry) => void;
  onStart: (e: DailyEntry) => void;
}) {
  const ratios = useRatios(entries);
  const { now, rest } = fileOrder(entries, selectedId);
  // Al elegir una ficha su <li> desaparece: el foco pasa al botón de la ficha elegida.
  const focusNow = useRef(false);
  return (
    <div className="file-box">
      {now && <NowCard entry={now} tone={toneOf(now)} label={label} isToday={isToday} focusRef={focusNow} info={info} active={activeId === now.id} onStart={() => onStart(now)} onToggle={() => onToggle(now)} />}
      {rest.length > 0 && (
        <ol className="file-cards" aria-label={label}>
          {rest.map((e) => {
            const tone = toneOf(e);
            return (
              <li key={e.id} className={`file-card tone-${tone}${e.completed ? " is-done" : ""}`}>
                <span className="file-tab" aria-hidden>{TONES[tone].label}</span>
                <span className="file-time">{e.time ?? "—"}</span>
                <label className="file-check" title={e.completed ? "Hecha" : "Marcar como hecha"}>
                  <input type="checkbox" checked={!!e.completed} onChange={() => onToggle(e)} aria-label={e.title} />
                  <Check aria-hidden />
                </label>
                <button className="file-open" onClick={() => { focusNow.current = true; onSelect(e); }}>
                  <span className="file-title">{e.title}</span>
                  <small>{TONES[tone].label}{e.seconds_spent > 0 && <> · {fmtMinutes(e.seconds_spent)} hoy</>}</small>
                </button>
                <span className="file-bar" aria-hidden>
                  <i style={{ width: `${clamp(e.completed ? 1 : (ratios[e.id] ?? 0))}%` }} />
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** La ficha en curso: grande, con línea roja, renglones, el avance y el botón para seguir. */
function NowCard({ entry, tone, label, isToday, focusRef, info, active, onStart, onToggle }: {
  entry: DailyEntry; tone: Tone; label: string; isToday: boolean; focusRef: { current: boolean }; info: CoverInfo | null; active: boolean; onStart: () => void; onToggle: () => void;
}) {
  const { Icon, label: kind } = TONES[tone];
  const p = info?.progress;
  const go = useRef<HTMLButtonElement>(null);
  const tag = isToday ? "Ahora" : "Elegida";
  useEffect(() => {
    if (!focusRef.current) return;
    focusRef.current = false;
    go.current?.focus();
  }, [entry.id, focusRef]);
  return (
    <section className={`file-now tone-${tone}${entry.completed ? " is-done" : ""}`} aria-label={`${label}: ${tag}`}>
      <span className="file-tab" aria-hidden>{kind}</span>
      <p className="now-when">{tag}{entry.time && <> · {entry.time}</>}</p>
      <h3>{entry.title}</h3>
      <p className="now-meta">
        <Icon aria-hidden /> {kind}
        {info?.resource && <span className="now-resource">· {info.resource}</span>}
      </p>
      {p && (
        <p className="now-progress">
          Va por {p.value}
          {p.of && <> de {p.of}</>}
        </p>
      )}
      {info?.note && (
        <p className={`now-note${info.missing ? " is-warn" : ""}`}>
          {info.missing && <TriangleAlert aria-hidden />} {info.note}
        </p>
      )}
      <div className="now-actions">
        <button ref={go} className="btn lg now-go" onClick={onStart}>
          {active ? "Volver al recurso" : (info?.verb ?? "Empezar")}
        </button>
        {p?.ratio != null && (
          <span className="now-bar">
            <span className="file-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamp(entry.completed ? 1 : p.ratio))} aria-label="Avance">
              <i style={{ width: `${clamp(entry.completed ? 1 : p.ratio)}%` }} />
            </span>
            <b aria-hidden>{Math.round(clamp(entry.completed ? 1 : p.ratio))} %</b>
          </span>
        )}
        <label className="check">
          <input type="checkbox" checked={!!entry.completed} onChange={onToggle} aria-label={entry.title} />
          Hecha
        </label>
        {entry.seconds_spent > 0 && <span className="now-time">{fmtMinutes(entry.seconds_spent)} hoy</span>}
      </div>
    </section>
  );
}
