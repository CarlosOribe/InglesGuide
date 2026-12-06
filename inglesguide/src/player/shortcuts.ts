export type PlayerAction =
  | "toggle" | "back" | "fwd" | "markA" | "markB" | "clearLoop" | "repeatLine" | "slower" | "faster" | "toggleSubs";

const KEYS: Record<string, PlayerAction> = {
  " ": "toggle",
  ArrowLeft: "back",
  ArrowRight: "fwd",
  a: "markA",
  b: "markB",
  Escape: "clearLoop",
  r: "repeatLine",
  ",": "slower",
  ".": "faster",
  s: "toggleSubs",
};

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t.contentEditable === "true" || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

/** Atajo del reproductor, o null si no es uno o si se está escribiendo. */
export function playerAction(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "target">): PlayerAction | null {
  if (e.ctrlKey || e.altKey || e.metaKey || isTyping(e.target)) return null;
  return KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? null;
}
