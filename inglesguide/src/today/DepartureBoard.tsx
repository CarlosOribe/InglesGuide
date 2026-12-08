import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { TONES, type Tone } from "../ui/activity";
import { fmtMinutes } from "../ui/format";
import type { DailyEntry } from "../routine/routineRepo";
import type { CoverInfo } from "./coverInfo";
import { useCoverArt } from "./coverArt";

/** Diseño «Tablero de salidas»: Hoy como el tablero de un aeropuerto. Mismos datos y acciones que el estante. */

export type FlightStatus = "hecha" | "embarcando" | "atrasada" | "a-horario" | "sin-hora";
export const STATUS_LABEL: Record<FlightStatus, string> = {
  hecha: "Hecha",
  embarcando: "Embarcando",
  atrasada: "Atrasada",
  "a-horario": "A horario",
  "sin-hora": "Cuando quieras",
};

const minutesOf = (time: string | null) => (time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) : null);

/** Lo hecho arriba (ya salió), después lo pendiente por hora; sin hora, al final. Estable dentro de cada grupo. */
export function boardOrder<T extends { completed: 0 | 1; time: string | null }>(items: T[]): T[] {
  const key = (x: T) => minutesOf(x.time) ?? 24 * 60;
  return items
    .map((x, i) => ({ x, i }))
    .sort((a, b) => b.x.completed - a.x.completed || key(a.x) - key(b.x) || a.i - b.i)
    .map(({ x }) => x);
}

export function flightStatus(e: { completed: 0 | 1; time: string | null }, selected: boolean, nowMinutes: number): FlightStatus {
  if (e.completed) return "hecha";
  if (selected) return "embarcando";
  const t = minutesOf(e.time);
  if (t === null) return "sin-hora";
  return t < nowMinutes ? "atrasada" : "a-horario";
}

const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

const reducedMotion = () => {
  const m = document.documentElement.dataset.motion;
  if (m === "reduced") return true;
  if (m === "on") return false;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
};

/** La fila que cambia de lugar se desliza hasta el nuevo, sin desaparecer (técnica FLIP). */
function useRowsGlide(order: string) {
  const list = useRef<HTMLOListElement>(null);
  const last = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
    const next = new Map(rows.map((r) => [r.dataset.key!, r.getBoundingClientRect().top]));
    if (!reducedMotion() && typeof rows[0]?.animate === "function")
      for (const r of rows) {
        const before = last.current.get(r.dataset.key!);
        const dy = before === undefined ? 0 : before - next.get(r.dataset.key!)!;
        if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      }
    last.current = next;
  }, [order]);
  return list;
}

export function DepartureBoard({ entries, selectedId, toneOf, label, onSelect, onToggle }: {
  entries: DailyEntry[];
  selectedId: number | null;
  toneOf: (e: DailyEntry) => Tone;
  label: string;
  onSelect: (e: DailyEntry) => void;
  onToggle: (e: DailyEntry) => void;
}) {
  const [now, setNow] = useState(nowMinutes);
  useEffect(() => {
    const t = setInterval(() => setNow(nowMinutes()), 60_000);
    return () => clearInterval(t);
  }, []);
  const rows = boardOrder(entries);
  const list = useRowsGlide(rows.map((e) => `${e.id}:${e.completed}`).join(","));

  return (
    <div className="board">
      <div className="board-head" aria-hidden>
        <span>Hora</span>
        <span>Tarea</span>
        <span>Puerta</span>
        <span>Estado</span>
      </div>
      <ol className="board-rows" ref={list} aria-label={label}>
        {rows.map((e) => {
          const tone = toneOf(e);
          const status = flightStatus(e, e.id === selectedId, now);
          return (
            <li key={e.id} data-key={e.id} className={`flight tone-${tone} is-${status}`}>
              <button className="flight-open" onClick={() => onSelect(e)} aria-current={e.id === selectedId ? "true" : undefined}>
                <span className="flight-time">{e.time ?? "--:--"}</span>
                <span className="flight-title">{e.title}</span>
                <span className="flight-gate">{TONES[tone].label}</span>
                <span className="flight-status">{STATUS_LABEL[status]}</span>
              </button>
              {e.id !== selectedId && (
                <label className="flight-check" title={e.completed ? "Hecha" : "Marcar como hecha"}>
                  <input type="checkbox" checked={!!e.completed} onChange={() => onToggle(e)} aria-label={e.title} />
                  <Check aria-hidden />
                </label>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Los días que no son hoy: el plan, sin estado ni acciones. */
export function PlannedBoard({ items, label }: { items: { key: string; time: string | null; title: string; tone: Tone }[]; label: string }) {
  return (
    <div className="board">
      <div className="board-head" aria-hidden>
        <span>Hora</span>
        <span>Tarea</span>
        <span>Puerta</span>
        <span>Estado</span>
      </div>
      <ol className="board-rows" aria-label={label}>
        {items.map((b) => (
          <li key={b.key} className={`flight tone-${b.tone} is-a-horario`}>
            <div className="flight-open">
              <span className="flight-time">{b.time ?? "--:--"}</span>
              <span className="flight-title">{b.title}</span>
              <span className="flight-gate">{TONES[b.tone].label}</span>
              <span className="flight-status">Programada</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** La tarea abierta: una tarjeta de embarque con sus datos en segmentos y el botón para seguir. */
export function BoardingPass({ entry, tone, info, active, onStart, onToggle }: {
  entry: DailyEntry; tone: Tone; info: CoverInfo | null; active: boolean; onStart: () => void; onToggle: () => void;
}) {
  const { Icon, label } = TONES[tone];
  const art = useCoverArt(info?.art);
  const p = info?.progress;
  return (
    <article className={`pass tone-${tone}${entry.completed ? " is-done" : ""}`} aria-labelledby={`pass-${entry.id}`}>
      <div className="pass-seg pass-main">
        {art && <img className="pass-art" src={art} alt={`Portada de ${info?.resource ?? entry.title}`} />}
        <div>
          <small>Tarea</small>
          <h2 id={`pass-${entry.id}`}>{entry.title}</h2>
          <p className="pass-meta">
            <Icon aria-hidden /> {label}
            {entry.time && <> · {entry.time}</>}
            {info?.resource && <> · {info.resource}</>}
          </p>
        </div>
      </div>
      {p && (
        <div className="pass-seg">
          <small>Vas por</small>
          <strong>{p.value}</strong>
          {p.of && <span className="pass-of">de {p.of}</span>}
          {p.ratio !== null && (
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.ratio * 100)} aria-label="Avance">
              <i style={{ width: `${p.ratio * 100}%` }} />
            </div>
          )}
        </div>
      )}
      <div className="pass-seg pass-actions">
        <button className="btn lg pass-go" onClick={onStart}>
          {active ? "Volver al recurso" : (info?.verb ?? "Empezar")}
        </button>
        <label className="check">
          <input type="checkbox" checked={!!entry.completed} onChange={onToggle} aria-label={entry.title} />
          Hecha
        </label>
        {entry.seconds_spent > 0 && <span className="pass-time">{fmtMinutes(entry.seconds_spent)} hoy</span>}
      </div>
      {info?.note && (
        <p className={`pass-note${info.missing ? " is-warn" : ""}`}>
          {info.missing && <TriangleAlert aria-hidden />} {info.note}
        </p>
      )}
    </article>
  );
}
