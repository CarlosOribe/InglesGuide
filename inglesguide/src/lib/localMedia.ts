import { convertFileSrc, invoke } from "@tauri-apps/api/core";

/**
 * WebKitGTK 2.54.4 dejó de reproducir audio/video por asset:// y de mandar Referer desde tauri://
 * (YouTube responde "Error 153"). Ambos se sirven por un http local con token (src-tauri/src/media.rs).
 * Sin ese servidor (vista previa en el navegador, tests) se sigue usando asset://.
 */
let base: string | null = null;

export async function initMediaServer(): Promise<void> {
  try {
    const { port, token } = await invoke<{ port: number; token: string }>("media_server");
    base = `http://127.0.0.1:${port}/${token}`;
  } catch (e) {
    console.error("Sin servidor local de audio y video", e);
  }
}

export const mediaSrc = (path: string): string => (base ? `${base}/media?path=${encodeURIComponent(path)}` : convertFileSrc(path));

/** Página puente de YouTube y el origen con el que hay que hablarle, o null si no hay servidor. */
export const youtubeHost = (videoId: string): { src: string; origin: string } | null =>
  base ? { src: `${base}/yt?v=${encodeURIComponent(videoId)}`, origin: new URL(base).origin } : null;
