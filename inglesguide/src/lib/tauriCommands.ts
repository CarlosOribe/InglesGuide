import { invoke } from "@tauri-apps/api/core";

export interface ScannedFile {
  path: string;
  folder: string;
  name: string;
  kind: "pdf" | "video_local" | "audio_local";
}

export const scanFolder = (path: string) => invoke<ScannedFile[]>("scan_folder", { path });
export const pathsExist = (paths: string[]) => invoke<boolean[]>("paths_exist", { paths });
export const allowAssetPath = (path: string, isDir: boolean) => invoke<void>("allow_asset_path", { path, isDir });
/** Abre Anki (o lo trae al frente) y, con AnkiConnect, muestra ese mazo. Rechaza con "anki-no-instalado". */
export const openAnki = (deck: string | null) => invoke<void>("open_anki", { deck });
/** Mazos de Anki vía AnkiConnect; vacío si Anki está cerrado o sin el complemento. */
export const ankiDecks = () => invoke<string[]>("anki_decks");
/** Texto del subtítulo en inglés de un recurso (junto al archivo, o en caché si es un enlace), o null. */
export const findSubtitles = (mediaPath: string) => invoke<string | null>("find_subtitles", { mediaPath });
