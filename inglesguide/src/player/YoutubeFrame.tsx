import { useEffect, useRef } from "react";
import { createBridge, embedUrl } from "./ytBridge";
import { youtubeHost } from "../lib/localMedia";
import type { YtPlayer } from "./youtubeEngine";

/** El reproductor de YouTube (modo enlace), aislado en su iframe. `onError(-1)` = no se pudo cargar YouTube. */
export function YoutubeFrame({ videoId, onReady, onState, onError, onBeforeDestroy }: {
  videoId: string;
  onReady: (p: YtPlayer) => void;
  onState: (state: number) => void;
  onError: (code: number) => void;
  onBeforeDestroy: (p: YtPlayer) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const cb = useRef({ onReady, onState, onError, onBeforeDestroy });
  cb.current = { onReady, onState, onError, onBeforeDestroy };

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    let dead = false;
    const player: YtPlayer = createBridge(
      iframe,
      {
        onReady: () => !dead && cb.current.onReady(player),
        onState: (s) => !dead && cb.current.onState(s),
        onError: (c) => !dead && cb.current.onError(c),
      },
      youtubeHost(videoId)?.origin,
    );
    return () => {
      dead = true;
      try {
        cb.current.onBeforeDestroy(player);
      } finally {
        player.destroy();
      }
    };
  }, [videoId]);

  // Un clic en el video le da el foco al iframe y las teclas dejan de llegar a la app: se lo devolvemos.
  useEffect(() => {
    const onBlur = () =>
      setTimeout(() => {
        const a = document.activeElement;
        if (a instanceof HTMLIFrameElement && host.current?.contains(a)) host.current.focus({ preventScroll: true });
      });
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, []);

  return (
    <div className="yt-frame" ref={host} tabIndex={-1}>
      <iframe
        ref={frame}
        key={videoId}
        src={youtubeHost(videoId)?.src ?? embedUrl(videoId, window.location.origin)}
        title="Video de YouTube"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}
