/** Lo que la barra de controles necesita de un reproductor: <audio>/<video> o el de YouTube. */
export interface MediaEngine {
  time(): number;
  duration(): number;
  paused(): boolean;
  play(): void;
  pause(): void;
  seek(t: number): void;
  setRate(r: number): void;
  /** Velocidades que admite; undefined = todas. */
  rates(): number[] | undefined;
  /** El reproductor detrás del motor (para saber si sigue siendo el actual). */
  owner: unknown;
}

export function htmlEngine(el: HTMLMediaElement): MediaEngine {
  return {
    time: () => el.currentTime,
    duration: () => (Number.isFinite(el.duration) ? el.duration : 0),
    paused: () => el.paused,
    play: () => void el.play()?.catch(() => {}),
    pause: () => el.pause(),
    seek: (t) => {
      el.currentTime = Math.max(0, t);
    },
    setRate: (r) => {
      el.preservesPitch = true;
      el.playbackRate = r;
    },
    rates: () => undefined,
    owner: el,
  };
}
