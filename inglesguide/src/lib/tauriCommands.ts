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
