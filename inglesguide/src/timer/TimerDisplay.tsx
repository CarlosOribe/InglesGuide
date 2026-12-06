import { useEffect } from "react";
import { useTimer } from "./timerStore";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Único componente suscrito a elapsedSeconds: el resto de la app no se re-renderiza cada segundo. */
export function TimerDisplay() {
  const running = useTimer((s) => s.startedAtMs !== null);
  const elapsed = useTimer((s) => s.elapsedSeconds);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => useTimer.getState().tick(), 1000);
    return () => clearInterval(id);
  }, [running]);

  if (!running) return null;
  return (
    <span className="timer" aria-live="off">
      ⏱ {fmt(elapsed)} <button onClick={() => useTimer.getState().stop()}>Detener</button>
    </span>
  );
}
