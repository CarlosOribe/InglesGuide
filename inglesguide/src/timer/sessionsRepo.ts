import type { Db } from "../db/db";
import type { LinkKind } from "../routine/parseRoutine";

export type Activity = "pdf" | "video" | "audio" | "anki" | "custom";

const MIN_SECONDS = 5; // descarta clics accidentales

export function activityFor(kind: LinkKind | null): Activity {
  switch (kind) {
    case "pdf":
    case "video":
    case "anki":
      return kind;
    case "audio":
    case "playlist":
      return "audio";
    default:
      return "custom";
  }
}

export async function recordSession(
  db: Db,
  s: { entryId: number | null; activity: Activity; startedAt: string; seconds: number },
): Promise<void> {
  if (s.seconds < MIN_SECONDS) return;
  // Si la entrada se borró (cambio de perfil o edición) la sesión se guarda igual, sin entrada.
  await db.execute("INSERT INTO study_sessions (entry_id, activity, started_at, seconds) VALUES ((SELECT id FROM daily_entries WHERE id = ?), ?, ?, ?)", [
    s.entryId,
    s.activity,
    s.startedAt,
    s.seconds,
  ]);
  if (s.entryId !== null) {
    await db.execute("UPDATE daily_entries SET seconds_spent = seconds_spent + ? WHERE id = ?", [s.seconds, s.entryId]);
  }
}
