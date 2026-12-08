import { useState } from "react";
import { Cloud, Download, Search, X } from "lucide-react";
import { getDb } from "../db";
import { ytFetchSubs, ytProbe, type YtProbe } from "../lib/tauriCommands";
import { useDownloads, ytMessage } from "./downloadsStore";
import { addLinks } from "./youtubeRepo";

const hostOf = (url: string) => {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" && !u.username && u.hostname.includes(".") ? u.hostname : null;
  } catch {
    return null;
  }
};
const isYoutube = (host: string) => /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(host);

const mb = (bytes: number) => (bytes / 1e6).toLocaleString("es", { maximumFractionDigits: bytes < 1e7 ? 1 : 0 });

/** Pegar un enlace de YouTube u otra página. YouTube: descargar o guardar solo el enlace; otras páginas: descargar. */
export function YoutubeAdd({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [url, setUrl] = useState("");
  const [probe, setProbe] = useState<YtProbe | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyDownload = useDownloads((s) => !!s.active);
  const youtube = isYoutube(hostOf(url) ?? "");

  async function search(ev: React.FormEvent) {
    ev.preventDefault();
    setProbe(null);
    setError("");
    if (!hostOf(url)) return setError("Pega un enlace que empiece con https:// (YouTube, Vimeo, TED…).");
    setBusy(true);
    try {
      setProbe(await ytProbe(url.trim()));
    } catch (e) {
      setError(ytMessage(String(e)));
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!probe) return;
    const titles = Object.fromEntries(probe.entries.map((e) => [e.id, e.title]));
    useDownloads.getState().start(url.trim(), probe.playlist ? probe.title : null, { label: probe.title, titles });
    onClose();
  }

  async function saveLink() {
    if (!probe) return;
    await addLinks(getDb(), probe.entries, probe.playlist ? { id: probe.id, title: probe.title } : null);
    onSaved();
    onClose();
    // Solo los subtítulos (pocos KB), de a uno y sin bloquear: la transcripción funciona igual que con un archivo.
    for (const e of probe.entries) await ytFetchSubs(e.id).catch(() => false);
  }

  return (
    <section className="yt-add" aria-label="Agregar de internet">
      <form className="yt-form" onSubmit={search}>
        <label className="field">
          Enlace del video o la lista
          <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… (YouTube, Vimeo, TED, podcasts…)" autoFocus />
        </label>
        <button className="btn primary" type="submit" disabled={busy || !url.trim()}>
          <Search aria-hidden /> {busy ? "Buscando…" : "Buscar"}
        </button>
        <button className="btn ghost icon" type="button" aria-label="Cerrar" onClick={onClose}>
          <X aria-hidden />
        </button>
      </form>
      {error && (
        <p className="cover-note is-warn" role="alert">
          {error}
        </p>
      )}
      {probe && (
        <div className="yt-choice">
          <h3>{probe.title}</h3>
          <p className="muted">
            {probe.playlist ? `Lista · ${probe.entries.length} videos` : `Video${probe.approxBytes ? ` · unos ${mb(probe.approxBytes)} MB` : ""}`}
          </p>
          <div className="yt-options">
            <button className="btn yt-option" onClick={download} disabled={busyDownload}>
              <Download aria-hidden />
              <span>
                <b>Descargar</b>
                <small>Funciona sin internet · ocupa espacio en tu equipo</small>
              </span>
            </button>
            {youtube && (
              <button className="btn yt-option" onClick={saveLink}>
                <Cloud aria-hidden />
                <span>
                  <b>Guardar enlace</b>
                  <small>Se reproduce desde YouTube · necesita internet</small>
                </span>
              </button>
            )}
          </div>
          {!youtube && <p className="muted">Solo YouTube se puede ver sin descargar; de esta página se baja a tu equipo.</p>}
          {busyDownload && <p className="muted">Ya hay una descarga en curso</p>}
        </div>
      )}
    </section>
  );
}
