import type { Activity } from "../timer/sessionsRepo";
import { TONES, toneOfActivity } from "./activity";
import { fmtMinutes } from "./format";

const ORDER: Activity[] = ["pdf", "audio", "video", "anki", "custom"];

/** Tiempo por actividad, con su color y el total. */
export function TimeByTone({ seconds, empty }: { seconds: Partial<Record<Activity, number>>; empty: string }) {
  const total = Object.values(seconds).reduce((a, b) => a + (b ?? 0), 0);
  if (!total) return <p className="muted">{empty}</p>;
  return (
    <ul className="time-list">
      {ORDER.filter((a) => seconds[a]).map((a) => {
        const tone = toneOfActivity(a);
        return (
          <li key={a} className={`tone-${tone}`}>
            <span className="swatch" aria-hidden />
            <span>{TONES[tone].label}</span>
            <b>{fmtMinutes(seconds[a]!)}</b>
          </li>
        );
      })}
      <li className="time-total">
        <span />
        <span>Total</span>
        <b>{fmtMinutes(total)}</b>
      </li>
    </ul>
  );
}
