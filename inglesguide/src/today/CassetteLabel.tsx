import { useEffect, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { getDb } from "../db";
import { TONES, type Tone } from "../ui/activity";
import { fmtMinutes } from "../ui/format";
import type { DailyEntry } from "../routine/routineRepo";
import { coverInfo, type CoverInfo } from "./coverInfo";

/** Diseño «Curso en casete»: Hoy como la carátula de un casete. Mismos datos y acciones que el estante. */

/** Hasta esta hora es el lado A (la mañana). */
const SIDE_B_FROM = "13:00";

/** Lado A: antes de las 13:00. Lado B: desde las 13:00 y, al final, lo que no tiene hora. Cada lado por hora. */
export function cassetteSides<T extends { time: string | null }>(items: T[]): { a: T[]; b: T[] } {
  const byTime = (x: T, y: T) => (x.time ?? "99").localeCompare(y.time ?? "99");
  const sorted = items.map((x, i) => ({ x, i })).sort((p, q) => byTime(p.x, q.x) || p.i - q.i).map(({ x }) => x);
  return { a: sorted.filter((x) => x.time !== null && x.time < SIDE_B_FROM), b: sorted.filter((x) => x.time === null || x.time >= SIDE_B_FROM) };
}

const linkOf = (e: DailyEntry) => (e.link_kind ? { kind: e.link_kind, target: e.link_target, anchor: e.link_anchor } : null);

/** El avance de cada pista (0..1) para su franja; sin dato, null. */
export function useRatios(entries: DailyEntry[]): Record<number, number | null> {
  const [ratios, setRatios] = useState<Record<number, number | null>>({});
  const key = entries.map((e) => `${e.id}:${e.completed}:${e.link_kind}:${e.link_target}:${e.link_anchor}`).join("|");
  useEffect(() => {
    let live = true;
    Promise.all(entries.map(async (e) => [e.id, (await coverInfo(getDb(), linkOf(e)).catch(() => null))?.progress?.ratio ?? null] as const)).then(
      (pairs) => live && setRatios(Object.fromEntries(pairs)),
    );
    return () => {
      live = false;
    };
  }, [key]);
  return ratios;
}

export function CassetteLabel({ entries, selectedId, toneOf, label, info, activeId, onSelect, onToggle, onStart }: {
  entries: DailyEntry[];
  selectedId: number | null;
  toneOf: (e: DailyEntry) => Tone;
  label: string;
  /** Datos de la pista abierta. */
  info: CoverInfo | null;
  activeId: number | null;
  onSelect: (e: DailyEntry) => void;
  onToggle: (e: DailyEntry) => void;
  onStart: (e: DailyEntry) => void;
}) {
  const ratios = useRatios(entries);
  const { a, b } = cassetteSides(entries);
  // Numeración corrida, como en la carátula: el lado B sigue donde terminó el A.
  const num = new Map([...a, ...b].map((e, i) => [e.id, String(i + 1).padStart(2, "0")]));

  const track = (e: DailyEntry) => {
    const tone = toneOf(e);
    const ratio = e.completed ? 1 : (ratios[e.id] ?? 0);
    const fill = <i style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} />;
    if (e.id === selectedId) return <OpenTrack key={e.id} entry={e} n={num.get(e.id)!} tone={tone} info={info} active={activeId === e.id} onStart={() => onStart(e)} onToggle={() => onToggle(e)} />;
    return (
      <li key={e.id} className={`track tone-${tone}${e.completed ? " is-done" : ""}`}>
        <button className="track-open" onClick={() => onSelect(e)}>
          <span className="track-num">{num.get(e.id)}</span>
          <span className="track-title">{e.title}</span>
          <span className="track-time">{e.time ?? TONES[tone].label}</span>
          <span className="track-bar" aria-hidden>
            {fill}
          </span>
        </button>
        <label className="track-check" title={e.completed ? "Hecha" : "Marcar como hecha"}>
          <input type="checkbox" checked={!!e.completed} onChange={() => onToggle(e)} aria-label={e.title} />
          <Check aria-hidden />
        </label>
      </li>
    );
  };

  return (
    <div className="cassette">
      <div className="cassette-stripes" aria-hidden>
        {(["pdf", "anki", "libre", "audio", "video"] as const).map((t) => (
          <i key={t} style={{ background: `var(--c-${t})` }} />
        ))}
      </div>
      <div className="cassette-sides">
        <section className="side" aria-label={`${label}: lado A, mañana`}>
          <h2 className="side-title">Lado A · mañana</h2>
          {a.length ? <ol className="tracks">{a.map(track)}</ol> : <p className="side-empty">Nada a la mañana.</p>}
        </section>
        <section className="side" aria-label={`${label}: lado B, tarde`}>
          <h2 className="side-title">Lado B · tarde</h2>
          {b.length ? <ol className="tracks">{b.map(track)}</ol> : <p className="side-empty">Nada a la tarde.</p>}
        </section>
      </div>
    </div>
  );
}

/** La pista elegida, abierta en su lugar: avance grande y el botón para seguir. */
function OpenTrack({ entry, n, tone, info, active, onStart, onToggle }: {
  entry: DailyEntry; n: string; tone: Tone; info: CoverInfo | null; active: boolean; onStart: () => void; onToggle: () => void;
}) {
  const { Icon, label } = TONES[tone];
  const p = info?.progress;
  return (
    <li className={`track is-open tone-${tone}${entry.completed ? " is-done" : ""}`} aria-current="true">
      <article aria-labelledby={`track-${entry.id}`}>
        <div className="open-head">
          <span className="track-num">{n}</span>
          <div>
            <h3 id={`track-${entry.id}`}>{entry.title}</h3>
            <p className="open-meta">
              <Icon aria-hidden /> {label}
              {entry.time && <> · {entry.time}</>}
              {info?.resource && <> · {info.resource}</>}
            </p>
          </div>
        </div>
        {p && (
          <p className="open-progress">
            <b>{p.value}</b>
            {p.of && <span> / {p.of}</span>}
          </p>
        )}
        {p?.ratio != null && (
          <span className="track-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.ratio * 100)} aria-label="Avance">
            <i style={{ width: `${(entry.completed ? 1 : p.ratio) * 100}%` }} />
          </span>
        )}
        {info?.note && (
          <p className={`open-note${info.missing ? " is-warn" : ""}`}>
            {info.missing && <TriangleAlert aria-hidden />} {info.note}
          </p>
        )}
        <div className="open-actions">
          <button className="btn lg open-go" onClick={onStart}>
            {active ? "Volver al recurso" : (info?.verb ?? "Empezar")}
          </button>
          <label className="check">
            <input type="checkbox" checked={!!entry.completed} onChange={onToggle} aria-label={entry.title} />
            Hecha
          </label>
          {entry.seconds_spent > 0 && <span className="open-time">{fmtMinutes(entry.seconds_spent)} hoy</span>}
        </div>
      </article>
    </li>
  );
}
