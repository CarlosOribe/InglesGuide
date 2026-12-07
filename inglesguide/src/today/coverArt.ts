import { useEffect, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { coverArt } from "../lib/tauriCommands";

// Una consulta por recurso en la sesión: la tapa que se abre ya tiene la imagen si se vio antes.
const cache = new Map<string, Promise<string | null>>();

/** URL de la portada de `path`, o null mientras llega o si no tiene. */
export function useCoverArt(path: string | undefined): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!path) return;
    let live = true;
    if (!cache.has(path)) cache.set(path, coverArt(path).then((p) => (p ? convertFileSrc(p) : null)).catch(() => null));
    cache.get(path)!.then((s) => live && setSrc(s));
    return () => {
      live = false;
    };
  }, [path]);
  return src;
}
