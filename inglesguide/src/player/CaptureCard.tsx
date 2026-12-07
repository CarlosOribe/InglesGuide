import { useEffect, useState } from "react";
import { Layers, NotebookPen, X } from "lucide-react";
import { getDb } from "../db";
import { getSetting, setSetting } from "../library/libraryRepo";
import { ankiAddNote, ankiDecks, openAnki } from "../lib/tauriCommands";

const DECK_KEY = "capture_deck";
const OPEN_POLL_MS = 1000;
const OPEN_TRIES = 20;
const MESSAGES: Record<string, string> = {
  "anki-cerrado": "Abre Anki (con AnkiConnect) para enviar la tarjeta. Lo escrito no se pierde.",
  duplicada: "Ya tienes esa tarjeta en el mazo.",
  "sin-tipo-basico": "No encuentro el tipo de nota «Básico» en tu Anki.",
};

const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Reverso de la tarjeta de Anki: el significado y, debajo, el contexto. */
export const ankiBack = (meaning: string, context: string) =>
  [meaning.trim() && html(meaning.trim()), `<small>${html(context)}</small>`].filter(Boolean).join("<br><br>");

/** Tarjeta para guardar lo capturado de los subtítulos en las notas o en un mazo de Anki. */
export function CaptureCard({ text, context, onToNotes, onClose }: {
  text: string;
  /** La frase completa con título y minuto. */
  context: string;
  onToNotes(front: string, back: string): void;
  onClose(): void;
}) {
  const [front, setFront] = useState(text);
  const [back, setBack] = useState("");
  const [decks, setDecks] = useState<string[]>([]);
  const [deck, setDeck] = useState("");
  const [status, setStatus] = useState<{ warn: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => setFront(text), [text]);
  const loadDecks = () =>
    Promise.all([ankiDecks(), getSetting(getDb(), DECK_KEY, "")])
      .then(([names, last]) => {
        setDecks(names);
        setDeck(names.includes(last) ? last : (names[0] ?? ""));
        return names.length > 0;
      })
      .catch(() => false);
  useEffect(() => void loadDecks(), []);

  /** Abre Anki y espera a que AnkiConnect conteste con los mazos. */
  async function startAnki() {
    setOpening(true);
    setStatus(null);
    try {
      await openAnki(null);
      for (let tries = 0; tries < OPEN_TRIES; tries++) {
        await new Promise((r) => setTimeout(r, OPEN_POLL_MS));
        if (await loadDecks()) return;
      }
      setStatus({ warn: true, text: "Anki se abrió, pero no veo sus mazos. ¿Tiene instalado AnkiConnect (2055492159)?" });
    } catch (e) {
      setStatus({ warn: true, text: String(e) === "anki-no-instalado" ? "No encuentro Anki en este equipo." : `No se pudo abrir Anki: ${String(e)}` });
    } finally {
      setOpening(false);
    }
  }

  async function toAnki() {
    setSending(true);
    setStatus(null);
    try {
      await ankiAddNote(deck, html(front.trim()), ankiBack(back, context));
      setSetting(getDb(), DECK_KEY, deck).catch(console.error);
      onClose();
    } catch (e) {
      setStatus({ warn: true, text: MESSAGES[String(e)] ?? `Anki no aceptó la tarjeta: ${String(e)}` });
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      className="capture-card"
      aria-label="Capturar"
      onSubmit={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <label className="field">
        <span>Frente</span>
        <input value={front} onChange={(e) => setFront(e.target.value)} autoFocus />
      </label>
      <label className="field">
        <span>Reverso</span>
        <input value={back} onChange={(e) => setBack(e.target.value)} placeholder="Significado o nota…" />
      </label>
      <p className="muted capture-context">{context}</p>
      <div className="capture-actions">
        <button type="button" className="btn" onClick={() => onToNotes(front.trim(), back.trim())} disabled={!front.trim()}>
          <NotebookPen aria-hidden /> A notas
        </button>
        {decks.length > 0 ? (
          <>
            <select aria-label="Mazo de Anki" value={deck} onChange={(e) => setDeck(e.target.value)}>
              {decks.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <button type="button" className="btn primary" onClick={toAnki} disabled={!front.trim() || !deck || sending}>
              <Layers aria-hidden /> A Anki
            </button>
          </>
        ) : (
          <button type="button" className="btn ghost" onClick={startAnki} disabled={opening} title="Abre Anki para elegir el mazo">
            <Layers aria-hidden /> {opening ? "Abriendo Anki…" : "Abrir Anki"}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={onClose}>
          <X aria-hidden /> Cancelar
        </button>
      </div>
      {status && <p className={`cover-note${status.warn ? " is-warn" : ""}`} role="alert">{status.text}</p>}
    </form>
  );
}
