import type { MediaEngine } from "./engine";

/** Lo que usamos del reproductor de YouTube (lo implementa el puente de mensajes, ytBridge). */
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
