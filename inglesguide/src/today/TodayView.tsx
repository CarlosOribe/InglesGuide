import { useCallback, useEffect, useState } from "react";
import { getDb } from "../db";
import { DAY_LABELS, dayOfWeek, localDate } from "../routine/dates";
import type { ParsedBlock, StudyLink } from "../routine/parseRoutine";
import { addQuickTask, blocksForDay, entriesFor, materializeDay, setCompleted, type DailyEntry } from "../routine/routineRepo";
import { useNav } from "../nav/navStore";
import { resolveLink } from "../nav/resolveLink";
import { activityFor } from "../timer/sessionsRepo";
import { useTimer } from "../timer/timerStore";

const linkOf = (e: DailyEntry): StudyLink | null => (e.link_kind ? { kind: e.link_kind, target: e.link_target, anchor: e.link_anchor } : null);
const linkLabel = (l: StudyLink | null) => (l ? `@${l.kind}${l.target ? ":" + l.target : ""}${l.anchor ? "#" + l.anchor : ""}` : "");

export function TodayView() {
  const [today, setToday] = useState(localDate);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [otherDay, setOtherDay] = useState<number | null>(null);
  const [otherBlocks, setOtherBlocks] = useState<ParsedBlock[]>([]);
  const [quick, setQuick] = useState("");
  const activeEntry = useTimer((s) => s.entryId);

  const refresh = useCallback(async () => {
    const date = localDate();
    setToday(date);
    await materializeDay(getDb(), date);
    setEntries(await entriesFor(getDb(), date));
  }, []);

  useEffect(() => {
    refresh();
    // Cubre el cambio de día con la app abierta.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  useEffect(() => {
    if (otherDay !== null) blocksForDay(getDb(), otherDay).then(setOtherBlocks);
  }, [otherDay]);

  async function toggle(e: DailyEntry) {
    await setCompleted(getDb(), e.id, !e.completed);
    await refresh();
  }

  async function start(e: DailyEntry) {
    const link = linkOf(e);
    await useTimer.getState().start(e.id, activityFor(link?.kind ?? null));
    const view = link ? resolveLink(link) : null;
    if (view) useNav.getState().go(view);
    else await refresh();
  }

  async function addQuick(ev: React.FormEvent) {
    ev.preventDefault();
    if (!quick.trim()) return;
    await addQuickTask(getDb(), today, quick.trim());
    setQuick("");
    await refresh();
  }

  const todayDow = dayOfWeek(today);

  return (
    <section className="today">
      <nav className="days" aria-label="Días de la semana">
        {DAY_LABELS.map((label, i) => (
          <button key={label} aria-pressed={(otherDay ?? todayDow) === i} onClick={() => setOtherDay(i === todayDow ? null : i)}>
            {label}
          </button>
        ))}
      </nav>

      {otherDay !== null ? (
        <>
          <h2>Plan del {DAY_LABELS[otherDay]}</h2>
          <ul className="tasks">
            {otherBlocks.map((b) => (
              <li key={b.blockKey}>
                {b.time && <span className="time">{b.time}</span>} <span>{b.title}</span> <small>{linkLabel(b.link)}</small>
              </li>
            ))}
          </ul>
          {otherBlocks.length === 0 && <p>No hay tareas planificadas ese día.</p>}
          <button onClick={() => setOtherDay(null)}>Volver a hoy</button>
        </>
      ) : (
        <>
          <h2>Hoy · {today}</h2>
          <ul className="tasks">
            {entries.map((e) => (
              <li key={e.id} className={e.completed ? "done" : undefined}>
                <label>
                  <input type="checkbox" checked={!!e.completed} onChange={() => toggle(e)} />
                  {e.time && <span className="time">{e.time}</span>} {e.title}
                </label>
                <small>{linkLabel(linkOf(e))}</small>
                {e.seconds_spent > 0 && <small> · {Math.round(e.seconds_spent / 60)} min</small>}
                <button onClick={() => start(e)} disabled={activeEntry === e.id}>
                  {activeEntry === e.id ? "En curso" : "Empezar"}
                </button>
              </li>
            ))}
          </ul>
          {entries.length === 0 && <p>No hay tareas para hoy. Escribe tu rutina en la sección Rutina.</p>}
          <form onSubmit={addQuick}>
            <label>
              Tarea rápida <input value={quick} onChange={(e) => setQuick(e.target.value)} />
            </label>
            <button type="submit">Agregar</button>
          </form>
        </>
      )}
    </section>
  );
}
