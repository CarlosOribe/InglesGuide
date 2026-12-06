import "./progress.css";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { getDb } from "../db";
import { dayOfWeek, DAY_LABELS, localDate } from "../routine/dates";
import type { Activity } from "../timer/sessionsRepo";
import { longDate } from "../ui/format";
import { TimeByTone } from "../ui/TimeByTone";
import {
  getThreshold,
  loadProgress,
  setThreshold,
  THRESHOLDS,
  weekSeconds,
  type Progress,
} from "./progressRepo";
import type { Day } from "./streak";

const MONTH = new Intl.DateTimeFormat("es", { month: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
});

const parse = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (date: string, n: number) => {
  const d = parse(date);
  return localDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
const mondayOf = (date: string) => addDays(date, -dayOfWeek(date));
const days = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
const pct = (t: number) => `${Math.round(t * 100)} %`;

function describe(d: Day): string {
  const when = longDate(d.date);
  switch (d.kind) {
    case "future":
      return `${when}: todavía no llega`;
    case "before":
      return `${when}: antes de empezar`;
    case "rest":
      return d.total
        ? `${when}: descanso, ${d.done} de ${d.total} tareas`
        : `${when}: descanso`;
    default:
      return d.total
        ? `${when}: ${d.done} de ${d.total} tareas`
        : `${when}: sin abrir la app`;
  }
}

const LEGEND: { kind: Day["kind"]; label: string }[] = [
  { kind: "missed", label: "Nada" },
  { kind: "below", label: "Bajo el umbral" },
  { kind: "met", label: "Cumplido" },
  { kind: "full", label: "Todo" },
  { kind: "rest", label: "Descanso" },
];

export function ProgressView({ today = localDate() }: { today?: string }) {
  const [threshold, setT] = useState<number | null>(null);
  const [p, setP] = useState<Progress | null>(null);
  const [week, setWeek] = useState(() => mondayOf(today));
  const [seconds, setSeconds] = useState<Partial<Record<Activity, number>>>({});

  useEffect(() => {
    getThreshold(getDb()).then(setT);
  }, []);
  useEffect(() => {
    if (threshold !== null) loadProgress(getDb(), today, threshold).then(setP);
  }, [today, threshold]);
  useEffect(() => {
    weekSeconds(getDb(), week).then(setSeconds);
  }, [week]);

  const choose = async (t: number) => {
    setT(t);
    await setThreshold(getDb(), t);
  };

  const isThisWeek = week === mondayOf(today);
  // Etiqueta de mes sobre la primera semana de cada mes.
  const months = p
    ? Array.from({ length: 12 }, (_, w) => {
        const first = p.days[w * 7].date;
        const prev = w ? p.days[(w - 1) * 7].date : null;
        return !prev || first.slice(5, 7) !== prev.slice(5, 7)
          ? MONTH.format(parse(first)).replace(".", "")
          : "";
      })
    : [];

  return (
    <div className="progress-page page">
      <header className="progress-head">
        <h1>Progreso</h1>
        <p className="muted">
          Tu constancia con la rutina en las últimas 12 semanas.
        </p>
      </header>

      <section className="stats" aria-label="Racha">
        <div className="stat">
          <span className="stat-label">Racha actual</span>
          <span className="stat-value">{p ? days(p.current) : "—"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Récord</span>
          <span className="stat-value">{p ? days(p.record) : "—"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Días cumplidos</span>
          <span className="stat-value">{p ? `${p.metInMap} de 84` : "—"}</span>
        </div>
        <fieldset className="threshold">
          <legend>Un día cuenta si completas al menos</legend>
          <div className="tabs" role="radiogroup">
            {THRESHOLDS.map((t) => (
              <label
                key={t}
                className="tab"
                data-checked={threshold === t || undefined}
              >
                <input
                  type="radio"
                  name="threshold"
                  className="sr-only"
                  checked={threshold === t}
                  onChange={() => choose(t)}
                />
                {pct(t)}
              </label>
            ))}
          </div>
          <p className="muted">
            Los días sin tareas en tu rutina son de descanso: no cortan la
            racha.
          </p>
        </fieldset>
      </section>

      <div className="progress-body">
        <section className="heat-wrap" aria-labelledby="heat-title">
          <h2 id="heat-title" className="section-title">
            Mapa de constancia
          </h2>
          <div className="heat-frame">
            <div className="heat-months" aria-hidden>
              {months.map((m, i) => (
                <span key={i}>{m}</span>
              ))}
            </div>
            <div className="heat-days" aria-hidden>
              {DAY_LABELS.map((d, i) => (
                <span key={d}>{i % 2 === 0 ? d : ""}</span>
              ))}
            </div>
            <ol
              className="heat"
              aria-label="Últimas 12 semanas, de lunes a domingo"
            >
              {p?.days.map((d) => (
                <li
                  key={d.date}
                  className={`cell k-${d.kind}${d.isToday ? " is-today" : ""}`}
                  title={describe(d)}
                  aria-label={describe(d)}
                />
              ))}
            </ol>
          </div>
          <ul className="heat-legend">
            {LEGEND.map((l) => (
              <li key={l.kind}>
                <span className={`cell k-${l.kind}`} aria-hidden />
                {l.label}
              </li>
            ))}
          </ul>
        </section>

        <section className="week-time" aria-labelledby="time-title">
          <div className="week-time-head">
            <h2 id="time-title" className="section-title">
              Tiempo por actividad
            </h2>
            <div className="week-nav">
              <button
                className="btn icon"
                aria-label="Semana anterior"
                onClick={() => setWeek(addDays(week, -7))}
              >
                <ChevronLeft aria-hidden />
              </button>
              <span>Semana del {DAY_MONTH.format(parse(week))}</span>
              <button
                className="btn icon"
                aria-label="Semana siguiente"
                disabled={isThisWeek}
                onClick={() => setWeek(addDays(week, 7))}
              >
                <ChevronRight aria-hidden />
              </button>
            </div>
          </div>
          <TimeByTone
            seconds={seconds}
            empty="No hay tiempo registrado esta semana."
          />
        </section>
      </div>
    </div>
  );
}
