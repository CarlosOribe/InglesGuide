import { fmtClock as fmt } from "../ui/format";
import { usePlayer } from "./playerStore";

/** Único componente suscrito al reloj de reproducción. */
export function MediaClock({ duration = 0 }: { duration?: number }) {
  const t = usePlayer((s) => s.activeMediaTimeSec);
  return (
    <p className="media-clock">
      {fmt(t)}
      {duration > 0 && <span> / {fmt(duration)}</span>}
    </p>
  );
}
