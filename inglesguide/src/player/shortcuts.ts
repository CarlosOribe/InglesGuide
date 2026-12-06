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

const TEXT_INPUTS = new Set(["text", "search", "url", "email", "number", "password", "tel"]);

function isTyping(t: HTMLElement): boolean {
  if (t.isContentEditable || t.contentEditable === "true" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return true;
  return t instanceof HTMLInputElement && TEXT_INPUTS.has(t.type);
}

/** La tecla ya la usa el control con foco: Espacio activa un botón o casilla; las flechas mueven la barra. */
function ownedByControl(t: HTMLElement, key: string): boolean {
  if (key === " ") return ["BUTTON", "SUMMARY", "A"].includes(t.tagName) || (t instanceof HTMLInputElement && (t.type === "checkbox" || t.type === "radio"));
  return (key === "ArrowLeft" || key === "ArrowRight") && t instanceof HTMLInputElement && t.type === "range";
}

/** Atajo del reproductor, o null si no es uno, si se está escribiendo o si la tecla es del control con foco. */
export function playerAction(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "target">): PlayerAction | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  if (e.target instanceof HTMLElement && (isTyping(e.target) || ownedByControl(e.target, e.key))) return null;
  return KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? null;
}
