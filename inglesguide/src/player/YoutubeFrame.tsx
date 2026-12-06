import { useEffect, useRef } from "react";
import { loadYoutubeApi, type YtPlayer } from "./youtubeEngine";

/** El reproductor de YouTube embebido (modo enlace). `onError(-1)` = no se pudo cargar YouTube. */
export function YoutubeFrame({ videoId, onReady, onState, onError, onBeforeDestroy }: {
  videoId: string;
  onReady: (p: YtPlayer) => void;
  onState: (state: number) => void;
  onError: (code: number) => void;
  onBeforeDestroy: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onReady, onState, onError, onBeforeDestroy });
  cb.current = { onReady, onState, onError, onBeforeDestroy };

  useEffect(() => {
    let dead = false;
    let player: YtPlayer | null = null;
    loadYoutubeApi()
      .then(() => {
        if (dead || !host.current || !window.YT) return;
        // YouTube reemplaza el elemento por su iframe: se le da uno propio, no el que maneja React.
        const mount = host.current.appendChild(document.createElement("div"));
        player = new window.YT.Player(mount, {
          videoId,
          host: "https://www.youtube.com",
          playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
          events: {
            onReady: () => !dead && player && cb.current.onReady(player),
            onStateChange: (e: { data: number }) => !dead && cb.current.onState(e.data),
            onError: (e: { data: number }) => !dead && cb.current.onError(e.data),
          },
        });
      })
      .catch(() => !dead && cb.current.onError(-1));
    return () => {
      dead = true;
      if (!player) return;
      try {
        cb.current.onBeforeDestroy();
      } finally {
        player.destroy();
      }
    };
  }, [videoId]);

  return <div className="yt-frame" ref={host} />;
}
