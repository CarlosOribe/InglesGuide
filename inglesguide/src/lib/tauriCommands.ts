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

export interface YtEntry { id: string; title: string }
export interface YtProbe { id: string; title: string; playlist: boolean; entries: YtEntry[]; approxBytes: number | null }
export interface YtProgress { title: string; percent: number; index: number; count: number }
export interface YtDone { folder: string; files: string[]; failed: string[] }
/** Título, si es lista, sus videos y (para un video) el tamaño estimado. */
export const ytProbe = (url: string) => invoke<YtProbe>("yt_probe", { url });
/** Empieza una descarga (de a una); el resultado llega por los eventos yt-progress / yt-done / yt-error. */
export const ytDownload = (url: string, playlistTitle: string | null) => invoke<void>("yt_download", { url, playlistTitle });
export const ytCancel = () => invoke<void>("yt_cancel");
/** Baja solo los subtítulos en inglés de un video a la caché; true si hay alguno. */
export const ytFetchSubs = (videoId: string) => invoke<boolean>("yt_fetch_subs", { videoId });
export const ytDownloadRoot = () => invoke<string>("yt_download_root");

export const subsModelReady = () => invoke<boolean>("subs_model_ready");
export const subsGenerate = (mediaPath: string) => invoke<void>("subs_generate", { mediaPath });
export const subsCancel = () => invoke<void>("subs_cancel");
export const ankiAddNote = (deck: string, front: string, back: string) => invoke<number>("anki_add_note", { deck, front, back });
export const hasSubtitles = (paths: string[]) => invoke<boolean[]>("has_subtitles", { paths });
export const coverArt = (path: string) => invoke<string | null>("cover_art", { path });
export const mediaExtent = (path: string) => invoke<number | null>("media_extent", { path });
