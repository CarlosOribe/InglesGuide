import type { MediaEngine } from "./engine";

/** Lo que usamos del reproductor de la IFrame API de YouTube. */
export interface YtPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(t: number, allowSeekAhead: boolean): void;
  setPlaybackRate(r: number): void;
  getAvailablePlaybackRates(): number[];
  destroy(): void;
}

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: object) => YtPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
export const YT_ENDED = 0;

export function youtubeEngine(p: YtPlayer): MediaEngine {
  return {
    time: () => p.getCurrentTime() ?? 0,
    duration: () => p.getDuration() || 0,
    paused: () => p.getPlayerState() !== YT_PLAYING,
    play: () => p.playVideo(),
    pause: () => p.pauseVideo(),
    seek: (t) => p.seekTo(Math.max(0, t), true),
    setRate: (r) => p.setPlaybackRate(r),
    rates: () => p.getAvailablePlaybackRates(),
    owner: p,
  };
}

let api: Promise<void> | null = null;

/** Carga la IFrame API una sola vez. */
export function loadYoutubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  api ??= new Promise<void>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = null;
      reject(new Error("sin-conexion"));
    };
    document.head.appendChild(s);
  });
  return api;
}
