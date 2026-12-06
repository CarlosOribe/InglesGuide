use std::path::Path;
use tauri::{AppHandle, Manager};
use walkdir::WalkDir;

#[derive(serde::Serialize, Debug, Clone, PartialEq)]
pub struct ScannedFile {
    pub path: String,
    pub folder: String,
    pub name: String,
    pub kind: String,
}

const SKIP_DIRS: [&str; 2] = ["node_modules", "target"];

fn kind_for(path: &Path) -> Option<&'static str> {
    if crate::youtube::is_partial(&path.file_name()?.to_string_lossy()) {
        return None; // restos de una descarga de YouTube a medias
    }
    let ext = path.extension()?.to_str()?.to_ascii_lowercase();
    match ext.as_str() {
        "pdf" => Some("pdf"),
        "mp4" | "mkv" | "webm" => Some("video_local"),
        "mp3" | "m4a" | "wav" => Some("audio_local"),
        _ => None,
    }
}

/// Recorre `root` sin seguir symlinks, saltando carpetas ocultas y pesadas, con límites de profundidad y cantidad.
pub fn scan_dir(root: &Path, max_depth: usize, max_files: usize) -> Vec<ScannedFile> {
    WalkDir::new(root)
        .follow_links(false)
        .max_depth(max_depth)
        .into_iter()
        .filter_entry(|e| {
            if e.depth() == 0 || !e.file_type().is_dir() {
                return true;
            }
            let name = e.file_name().to_string_lossy();
            !name.starts_with('.') && !SKIP_DIRS.contains(&name.as_ref())
        })
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_file())
        .filter_map(|e| {
            let kind = kind_for(e.path())?;
            Some(ScannedFile {
                path: e.path().to_string_lossy().into_owned(),
                folder: e.path().parent()?.to_string_lossy().into_owned(),
                name: e.file_name().to_string_lossy().into_owned(),
                kind: kind.to_string(),
            })
        })
        .take(max_files)
        .collect()
}

pub fn paths_exist_impl(paths: &[String]) -> Vec<bool> {
    paths.iter().map(|p| Path::new(p).exists()).collect()
}

#[tauri::command]
pub async fn scan_folder(path: String) -> Result<Vec<ScannedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || scan_dir(Path::new(&path), 8, 5000))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn paths_exist(paths: Vec<String>) -> Vec<bool> {
    paths_exist_impl(&paths)
}

/// Abre el protocolo de assets solo a lo que el usuario eligió (carpetas o archivos sueltos).
#[tauri::command]
pub fn allow_asset_path(app: AppHandle, path: String, is_dir: bool) -> Result<(), String> {
    let scope = app.asset_protocol_scope();
    if is_dir {
        scope.allow_directory(&path, true)
    } else {
        scope.allow_file(&path)
    }
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn touch(p: &Path) {
        fs::create_dir_all(p.parent().unwrap()).unwrap();
        fs::write(p, b"x").unwrap();
    }

    #[test]
    fn ignora_subtitulos_y_descargas_a_medias() {
        for name in ["x.vtt", "x.srt", "x.mp4.part", "x.ytdl", "x.f137.mp4.part", "x.f137.mp4", "x.f140.m4a", "x.temp.mp4"] {
            assert_eq!(kind_for(Path::new(name)), None, "{name}");
        }
    }

    #[test]
    fn indexa_extensiones_sin_importar_mayusculas() {
        let d = tempfile::tempdir().unwrap();
        for n in ["a.pdf", "CAP1.PDF", "b.Mp3", "c.mkv", "notas.txt"] {
            touch(&d.path().join(n));
        }
        let mut kinds: Vec<_> = scan_dir(d.path(), 8, 5000).into_iter().map(|f| (f.name, f.kind)).collect();
        kinds.sort();
        assert_eq!(
            kinds,
            vec![
                ("CAP1.PDF".into(), "pdf".into()),
                ("a.pdf".into(), "pdf".into()),
                ("b.Mp3".into(), "audio_local".into()),
                ("c.mkv".into(), "video_local".into()),
            ]
        );
    }

    #[test]
    fn salta_ocultas_y_pesadas() {
        let d = tempfile::tempdir().unwrap();
        for n in [".git/x.pdf", "node_modules/y.pdf", "target/z.pdf"] {
            touch(&d.path().join(n));
        }
        assert!(scan_dir(d.path(), 8, 5000).is_empty());
    }

    #[test]
    fn no_sigue_symlinks_en_bucle() {
        let d = tempfile::tempdir().unwrap();
        touch(&d.path().join("sub/a.pdf"));
        std::os::unix::fs::symlink(d.path(), d.path().join("sub/loop")).unwrap();
        assert_eq!(scan_dir(d.path(), 8, 5000).len(), 1);
    }

    #[test]
    fn respeta_limites() {
        let d = tempfile::tempdir().unwrap();
        for i in 0..10 {
            touch(&d.path().join(format!("{i}.pdf")));
        }
        assert_eq!(scan_dir(d.path(), 8, 3).len(), 3);
        let e = tempfile::tempdir().unwrap();
        touch(&e.path().join("a/b/hondo.pdf"));
        assert!(scan_dir(e.path(), 2, 5000).is_empty());
    }

    #[test]
    fn folder_es_el_padre() {
        let d = tempfile::tempdir().unwrap();
        touch(&d.path().join("Podcast/ep1.mp3"));
        let f = &scan_dir(d.path(), 8, 5000)[0];
        assert_eq!(f.folder, d.path().join("Podcast").to_string_lossy());
    }

    #[test]
    fn paths_exist_mezcla() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("a.pdf");
        touch(&p);
        assert_eq!(
            paths_exist_impl(&[p.to_string_lossy().into(), "/no/existe".into()]),
            vec![true, false]
        );
    }
}
