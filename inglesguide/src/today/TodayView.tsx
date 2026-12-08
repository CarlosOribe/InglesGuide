import "./today.css";
import { useCoverArt } from "./coverArt";
import { Bookend, Decor, useShelfLook } from "./ShelfDecor";
import { BoardingPass, DepartureBoard, PlannedBoard } from "./DepartureBoard";
import { mediaExtent } from "../lib/tauriCommands";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Flame, Plus, TriangleAlert } from "lucide-react";
import { getDb } from "../db";
import { DAY_LABELS, dayOfWeek, localDate } from "../routine/dates";
import type { ParsedBlock, StudyLink } from "../routine/parseRoutine";
import { addQuickTask, blocksForDay, entriesFor, materializeDay, setCompleted, weekPlan, type DailyEntry, type PlannedItem } from "../routine/routineRepo";
import { useNav } from "../nav/navStore";
import { resolveLink } from "../nav/resolveLink";
import { openAnki } from "../lib/tauriCommands";
import { activityFor, secondsByActivity, type Activity } from "../timer/sessionsRepo";
import { useTimer } from "../timer/timerStore";
import { TONES, toneOfLink, listTones, type Tone } from "../ui/activity";
import { fmtMinutes, longDate } from "../ui/format";
import { TimeByTone } from "../ui/TimeByTone";
import { getThreshold, loadProgress } from "../progress/progressRepo";
import { coverInfo, thickness, type CoverInfo } from "./coverInfo";
import { useAppearance } from "../settings/appearance";

const DAY_NAMES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
// Alturas de lomo levemente distintas, como en un estante real.
const SPINE_DROP = [0, 22, 10, 30, 6, 18, 26];

const linkOf = (e: { link_kind: StudyLink["kind"] | null; link_target: string | null; link_anchor: string | null }): StudyLink | null =>
  e.link_kind ? { kind: e.link_kind, target: e.link_target, anchor: e.link_anchor } : null;

function weekDates(today: string): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const monday = new Date(y, m - 1, d - dayOfWeek(today));
  return Array.from({ length: 7 }, (_, i) => localDate(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
}

export function TodayView() {
  const [today, setToday] = useState(localDate);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // El libro que se acaba de sacar del estante: solo ese se anima (al entrar a Hoy ya aparece abierto).
  const [opening, setOpening] = useState<number | null>(null);
  const [cover, setCover] = useState<CoverInfo | null>(null);
  const [week, setWeek] = useState<PlannedItem[][]>([]);
  const [seconds, setSeconds] = useState<Partial<Record<Activity, number>>>({});
  const [otherDay, setOtherDay] = useState<number | null>(null);
  const [otherBlocks, setOtherBlocks] = useState<ParsedBlock[]>([]);
  const [quick, setQuick] = useState("");
  const [streak, setStreak] = useState<number | null>(null);
  const [listToneMap, setListToneMap] = useState<Map<string, Tone>>(new Map());
  const activeEntry = useTimer((s) => s.entryId);
  const spineStyle = useAppearance((s) => s.spine);
  const thickOn = useAppearance((s) => s.thick);
  const look = useShelfLook();
  const design = useAppearance((s) => s.design);
  const [thick, setThick] = useState<Record<string, number>>({});

  const refresh = useCallback(async () => {
    const db = getDb();
    const date = localDate();
    setToday(date);
    await materializeDay(db, date);
    const list = await entriesFor(db, date);
    setEntries(list);
    setSelectedId((cur) => (list.some((e) => e.id === cur) ? cur : (list.find((e) => !e.completed) ?? list[0])?.id ?? null));
    setWeek(await weekPlan(db, weekDates(date)));
    setSeconds(await secondsByActivity(db, date));
    setStreak((await loadProgress(db, date, await getThreshold(db))).current);
    setListToneMap(await listTones(db));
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

  // Grosor de cada lomo según su material; la clave es el enlace, así sirve también para otros días.
  const linkKey = (l: StudyLink | null) => (l ? `${l.kind}:${l.target}:${l.anchor ?? ""}` : "");
  const shown = [...entries.map(linkOf), ...otherBlocks.map((b) => b.link)];
  const shownKey = shown.map(linkKey).join("|");
  useEffect(() => {
    if (!thickOn) return;
    let live = true;
    Promise.all(shown.map(async (l) => [linkKey(l), await thickness(getDb(), l, mediaExtent).catch(() => null)] as const)).then((pairs) => {
      if (live) setThick(Object.fromEntries(pairs.filter((p): p is readonly [string, number] => p[1] !== null)));
    });
    return () => {
      live = false;
    };
  }, [shownKey, thickOn]);
  const spineStyleOf = (i: number, l: StudyLink | null): React.CSSProperties => {
    const t = thickOn ? thick[linkKey(l)] : undefined;
    return { marginTop: SPINE_DROP[i % 7], ...(t !== undefined && { ["--thick" as string]: t }) };
  };

  const selected = entries.find((e) => e.id === selectedId) ?? null;
  useEffect(() => {
    setCover(null);
    if (selected) coverInfo(getDb(), linkOf(selected)).then(setCover);
  }, [selected?.id, selected?.completed]);

  async function toggle(e: DailyEntry) {
    await setCompleted(getDb(), e.id, !e.completed);
    await refresh();
  }

  async function start(e: DailyEntry) {
    if (cover?.removed) return useNav.getState().go({ name: "library" });
    const link = linkOf(e);
    if (activeEntry !== e.id) await useTimer.getState().start(e.id, activityFor(link?.kind ?? null), e.title);
    if (link?.kind === "anki") {
      try {
        await openAnki(link.target);
      } catch (err) {
        const note = err === "anki-no-instalado" ? "No encuentro Anki en este equipo." : `No se pudo abrir Anki: ${String(err)}`;
        setCover((c) => (c ? { ...c, missing: true, note } : c));
      }
      return refresh();
    }
    // coverInfo sabe adónde va cuando no basta el enlace: el libro que sigue de un estante, o un recurso por su nombre.
    const target = link?.kind === "playlist" || link?.kind === "seccion" ? (await coverInfo(getDb(), link)).target : undefined;
    const view = target ?? (link ? resolveLink(link) : null);
    if (view) useNav.getState().go(view);
    else await refresh();
  }

  async function addQuick(ev: React.FormEvent) {
    ev.preventDefault();
    if (!quick.trim()) return;
    const id = await addQuickTask(getDb(), localDate(), quick.trim());
    setQuick("");
    await refresh();
    setSelectedId(id);
  }

  const todayDow = dayOfWeek(today);
  const done = entries.filter((e) => e.completed).length;
  const studied = Object.values(seconds).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="today page">
      <section className="today-main" aria-labelledby="today-title">
        {otherDay === null ? (
          <>
            <header className="today-head">
              <h1 id="today-title">{longDate(today)}</h1>
              <p className="muted">
                {entries.length ? `${done} de ${entries.length} hechas` : "Sin tareas"} · {fmtMinutes(studied)} estudiados
              </p>
            </header>

            {entries.length === 0 ? (
              <EmptyShelf />
            ) : design === "salidas" ? (
              <>
                <DepartureBoard
                  entries={entries}
                  selectedId={selectedId}
                  label="Tareas de hoy"
                  toneOf={(e) => toneOfLink(e.link_kind, e.link_target, listToneMap)}
                  onSelect={(e) => setSelectedId(e.id)}
                  onToggle={toggle}
                />
                {selected && (
                  <BoardingPass
                    entry={selected}
                    tone={toneOfLink(selected.link_kind, selected.link_target, listToneMap)}
                    info={cover}
                    active={activeEntry === selected.id}
                    onStart={() => start(selected)}
                    onToggle={() => toggle(selected)}
                  />
                )}
              </>
            ) : (
              <ol className="shelf" data-spine={spineStyle} data-thick={thickOn || undefined} {...look.attrs} aria-label="Tareas de hoy">
                {look.bookends && <Bookend side="start" />}
                {entries.map((e, i) => {
                  const tone = toneOfLink(e.link_kind, e.link_target, listToneMap);
                  return e.id === selectedId ? (
                    <li key={e.id} className="shelf-slot">
                      <Cover entry={e} tone={tone} info={cover} active={activeEntry === e.id} opening={opening === e.id} onStart={() => start(e)} onToggle={() => toggle(e)} />
                    </li>
                  ) : (
                    <li key={e.id} className={`spine tone-${tone}${e.completed ? " is-done" : ""}`} style={spineStyleOf(i, linkOf(e))}>
                      <button
                        className="spine-face"
                        onClick={() => {
                          setSelectedId(e.id);
                          setOpening(e.id);
                        }}
                        aria-label={`Ver ${e.title}`}
                      >
                        <span className="spine-num">{i + 1}</span>
                        <span className="spine-title">{e.title}</span>
                        <span className="spine-meta">{e.time ?? TONES[tone].label}</span>
                      </button>
                      <label className="spine-check" title={e.completed ? "Hecha" : "Marcar como hecha"}>
                        <input type="checkbox" checked={!!e.completed} onChange={() => toggle(e)} aria-label={e.title} />
                        <Check aria-hidden />
                      </label>
                    </li>
                  );
                })}
                {look.bookends && <Bookend side="end" />}
                {look.decor && <Decor />}
              </ol>
            )}
          </>
        ) : (
          <>
            <header className="today-head">
              <h1 id="today-title">Plan del {DAY_NAMES[otherDay]}</h1>
              <p className="muted">Lo que la rutina activa tiene previsto ese día.</p>
            </header>
            {otherBlocks.length && design === "salidas" ? (
              <PlannedBoard
                label={`Tareas del ${DAY_NAMES[otherDay]}`}
                items={otherBlocks.map((b) => ({ key: b.blockKey, time: b.time, title: b.title, tone: toneOfLink(b.link?.kind ?? null, b.link?.target ?? null, listToneMap) }))}
              />
            ) : otherBlocks.length ? (
              <ol className="shelf is-preview" data-spine={spineStyle} data-thick={thickOn || undefined} {...look.attrs} aria-label={`Tareas del ${DAY_NAMES[otherDay]}`}>
                {look.bookends && <Bookend side="start" />}
                {otherBlocks.map((b, i) => {
                  const tone = toneOfLink(b.link?.kind ?? null, b.link?.target ?? null, listToneMap);
                  return (
                    <li key={b.blockKey} className={`spine tone-${tone}`} style={spineStyleOf(i, b.link)}>
                      <div className="spine-face">
                        <span className="spine-num">{i + 1}</span>
                        <span className="spine-title">{b.title}</span>
                        <span className="spine-meta">{b.time ?? TONES[tone].label}</span>
                      </div>
                    </li>
                  );
                })}
                {look.bookends && <Bookend side="end" />}
                {look.decor && <Decor />}
              </ol>
            ) : (
              <p className="shelf-empty muted">No hay tareas planificadas ese día.</p>
            )}
            <button className="btn" onClick={() => setOtherDay(null)}>
              <ArrowLeft aria-hidden /> Volver a hoy
            </button>
          </>
        )}
      </section>

      <aside className="today-side">
        <section aria-labelledby="week-title">
          <h2 id="week-title" className="section-title">Semana</h2>
          <ol className="week">
            {week.map((items, i) => {
              const isToday = i === todayDow;
              const viewing = (otherDay ?? todayDow) === i;
              const doneCount = items.filter((x) => x.completed).length;
              return (
                <li key={i}>
                  <button
                    className={`week-day${isToday ? " is-today" : ""}`}
                    aria-pressed={viewing}
                    aria-describedby={`week-${i}`}
                    onClick={() => setOtherDay(isToday ? null : i)}
                  >
                    <span className="mini-shelf" aria-hidden>
                      {items.map((x, j) => (
                        <i
                          key={j}
                          className={`tone-${toneOfLink(x.link?.kind ?? null, x.link?.target ?? null, listToneMap)}${x.completed ? " is-done" : ""}`}
                          style={{ marginTop: SPINE_DROP[j % 7] / 6 }}
                        />
                      ))}
                    </span>
                    {DAY_LABELS[i]}
                  </button>
                  <span id={`week-${i}`} className="sr-only">
                    {items.length ? `${doneCount} de ${items.length} hechas` : "sin tareas"}
                  </span>
                </li>
              );
            })}
          </ol>
          {streak !== null && (
            <button className="streak-link" onClick={() => useNav.getState().go({ name: "progress" })}>
              <Flame aria-hidden /> Racha: {streak} {streak === 1 ? "día" : "días"}
            </button>
          )}
        </section>

        <section>
          <form className="quick" onSubmit={addQuick}>
            <label className="field" htmlFor="quick-input">
              Tarea rápida
            </label>
            <div className="quick-row">
              <input id="quick-input" className="input" placeholder="p. ej. repasar verbos" value={quick} onChange={(e) => setQuick(e.target.value)} />
              <button type="submit" className="btn">
                <Plus aria-hidden /> Agregar
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="time-title">
          <h2 id="time-title" className="section-title">Tiempo de hoy</h2>
          <TimeByTone seconds={seconds} empty="Todavía no registraste tiempo hoy. Pulsa el botón de una tarea para empezar el cronómetro." />
        </section>
      </aside>
    </div>
  );
}

function Cover({ entry, tone, info, active, opening, onStart, onToggle }: {
  entry: DailyEntry; tone: Tone; info: CoverInfo | null; active: boolean; opening: boolean; onStart: () => void; onToggle: () => void;
}) {
  const { Icon, label } = TONES[tone];
  const art = useCoverArt(info?.art);
  return (
    <article className={`cover tone-${tone}${entry.completed ? " is-done" : ""}${opening ? " is-opening" : ""}`} aria-labelledby={`cover-${entry.id}`}>
      {opening && (
        // La tapa del libro: se abre al sacarlo del estante y deja ver el contenido. Solo decorativa.
        <div className={`cover-lid${art ? " has-art" : ""}`} aria-hidden>
          {art && <img className="cover-lid-art" src={art} alt="" />}
          <Icon />
          <span className="cover-lid-title">{entry.title}</span>
          <span className="cover-lid-label">{label}</span>
        </div>
      )}
      <div className="cover-band" />
      <div className="cover-body">
        <div className="cover-head">
          <div>
            <h2 id={`cover-${entry.id}`}>{entry.title}</h2>
            <p className="cover-meta">
              <Icon aria-hidden /> {label}
              {entry.time && <> · {entry.time}</>}
              {info?.resource && <> · {info.resource}</>}
            </p>
          </div>
          {art && <img className="cover-thumb" src={art} alt={`Portada de ${info?.resource ?? entry.title}`} />}
        </div>

        {info?.progress && (
          <div className="cover-progress">
            <p>
              <b>{info.progress.value}</b>
              {info.progress.of && <span> / {info.progress.of}</span>}
            </p>
            {info.progress.ratio !== null && (
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(info.progress.ratio * 100)} aria-label="Avance">
                <i style={{ width: `${info.progress.ratio * 100}%` }} />
              </div>
            )}
          </div>
        )}
        {info?.note && (
          <p className={`cover-note${info.missing ? " is-warn" : ""}`}>
            {info.missing && <TriangleAlert aria-hidden />} {info.note}
          </p>
        )}

        <div className="cover-actions">
          <button className="btn primary lg" onClick={onStart}>
            {active ? "Volver al recurso" : (info?.verb ?? "Empezar")}
          </button>
          <label className="check">
            <input type="checkbox" checked={!!entry.completed} onChange={onToggle} aria-label={entry.title} />
            Hecha
          </label>
        </div>
        {entry.seconds_spent > 0 && <p className="cover-time muted">{fmtMinutes(entry.seconds_spent)} dedicados hoy</p>}
      </div>
    </article>
  );
}

function EmptyShelf() {
  return (
    <div className="shelf-empty">
      <h2>Tu estante de hoy está vacío</h2>
      <p className="muted">Escribe tu rutina semanal y cada día aparecerán aquí sus tareas, o agrega una tarea rápida solo para hoy.</p>
      <button className="btn primary" onClick={() => useNav.getState().go({ name: "routine" })}>
        Escribir la rutina
      </button>
    </div>
  );
}
