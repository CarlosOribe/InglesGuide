import { useEffect } from "react";
import { Square, Timer } from "lucide-react";
import { toneOfActivity } from "../ui/activity";
import { fmtClock } from "../ui/format";
import { useTimer } from "./timerStore";

/** Único componente suscrito a elapsedSeconds: el resto de la app no se re-renderiza cada segundo. */
export function TimerDisplay() {
  const running = useTimer((s) => s.startedAtMs !== null);
  const elapsed = useTimer((s) => s.elapsedSeconds);
  const label = useTimer((s) => s.label);
  const activity = useTimer((s) => s.activity);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => useTimer.getState().tick(), 1000);
    return () => clearInterval(id);
  }, [running]);

  if (!running) return null;
  return (
    <div className={`timer tone-${toneOfActivity(activity)}`} role="group" aria-label="Cronómetro">
      <Timer aria-hidden />
      {label && <span className="label">{label}</span>}
      <b aria-live="off">{fmtClock(elapsed)}</b>
      <button className="btn" onClick={() => useTimer.getState().stop()}>
        <Square aria-hidden /> Detener
      </button>
    </div>
  );
}
