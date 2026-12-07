import type { YtPlayer } from "./youtubeEngine";

/**
 * Habla con el reproductor de YouTube solo por mensajes (postMessage), sin cargar su código en la app:
 * el iframe queda aislado en su propio origen y no puede tocar la base ni los comandos de la app.
 */
const YT = "https://www.youtube.com";
const YT_ORIGINS = new Set([YT, "https://www.youtube-nocookie.com"]);
const LISTEN_EVERY_MS = 250;
export const READY_TIMEOUT_MS = 15_000;
const PLAYING = 1;

export interface BridgeHandlers {
  onReady(): void;
  onState(state: number): void;
  onError(code: number): void;
}

export function embedUrl(videoId: string, origin: string): string {
  const q = new URLSearchParams({ enablejsapi: "1", disablekb: "1", playsinline: "1", rel: "0", origin });
  return `${YT}/embed/${encodeURIComponent(videoId)}?${q}`;
}

/** `peer`: con quién se habla; YouTube directo o la página puente del servidor local (lib/localMedia.ts). */
export function createBridge(iframe: HTMLIFrameElement, h: BridgeHandlers, peer: string = YT): YtPlayer {
  let ready = false;
  let dead = false;
  let time = 0;
  let at = performance.now();
  let state = -1;
  let duration = 0;
  let rate = 1;
  let rates: number[] = [1];

  const post = (msg: object) => iframe.contentWindow?.postMessage(JSON.stringify({ ...msg, id: 1, channel: "widget" }), peer);
  const trusted = (origin: string) => (peer === YT ? YT_ORIGINS.has(origin) : origin === peer);
  const command = (func: string, args: unknown[] = []) => post({ event: "command", func, args });
  const now = () => (state === PLAYING ? time + ((performance.now() - at) / 1000) * rate : time);
  const setTime = (t: number) => {
    time = t;
    at = performance.now();
  };

  // YouTube responde a quien se presenta; se repite hasta que conteste (el iframe puede tardar en cargar).
  const listen = () => {
    post({ event: "listening" });
    for (const ev of ["onReady", "onStateChange", "onError", "onPlaybackRateChange"]) command("addEventListener", [ev]);
  };
  const retry = setInterval(() => !ready && listen(), LISTEN_EVERY_MS);
  const giveUp = setTimeout(() => !ready && !dead && h.onError(-1), READY_TIMEOUT_MS);
  iframe.addEventListener("load", listen);

  function setState(s: number) {
    if (s === state) return;
    setTime(now());
    state = s;
    h.onState(s);
  }

  function absorb(info: unknown) {
    if (!info || typeof info !== "object") return;
    const i = info as Record<string, unknown>;
    if (typeof i.currentTime === "number") setTime(i.currentTime);
    if (typeof i.duration === "number" && i.duration > 0) duration = i.duration;
    if (typeof i.playbackRate === "number") rate = i.playbackRate;
    if (Array.isArray(i.availablePlaybackRates)) rates = i.availablePlaybackRates.filter((r): r is number => typeof r === "number");
    if (typeof i.playerState === "number") setState(i.playerState);
  }

  function onMessage(e: MessageEvent) {
    if (dead || e.source !== iframe.contentWindow || !trusted(e.origin)) return;
    let d: { event?: string; info?: unknown };
    try {
      d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
    } catch {
      return;
    }
    if (!d || typeof d !== "object") return;
    switch (d.event) {
      case "initialDelivery":
      case "infoDelivery":
        absorb(d.info);
        break;
      case "onReady":
        if (ready) return;
        ready = true;
        clearInterval(retry);
        clearTimeout(giveUp);
        h.onReady();
        break;
      case "onStateChange":
        if (typeof d.info === "number") setState(d.info);
        break;
      case "onPlaybackRateChange":
        if (typeof d.info === "number") rate = d.info;
        break;
      case "onError":
        if (typeof d.info === "number") h.onError(d.info);
        break;
    }
  }
  window.addEventListener("message", onMessage);

  return {
    getCurrentTime: now,
    getDuration: () => duration,
    getPlayerState: () => state,
    getAvailablePlaybackRates: () => rates,
    playVideo: () => command("playVideo"),
    pauseVideo: () => command("pauseVideo"),
    seekTo: (t, allowSeekAhead) => {
      setTime(t);
      command("seekTo", [t, allowSeekAhead]);
    },
    setPlaybackRate: (r) => {
      rate = r;
      command("setPlaybackRate", [r]);
    },
    destroy: () => {
      dead = true;
      clearInterval(retry);
      clearTimeout(giveUp);
      iframe.removeEventListener("load", listen);
      window.removeEventListener("message", onMessage);
    },
  };
}
