import { usePlayer } from "./playerStore";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Único componente suscrito al reloj de reproducción. */
export function MediaClock() {
  const t = usePlayer((s) => s.activeMediaTimeSec);
  return <span className="time">{fmt(t)}</span>;
}
