use std::path::Path;
use tauri::{AppHandle, Manager};

/// Subtítulo para `stem` entre los nombres de una carpeta, en este orden:
/// `.en.vtt`, `.en.srt`, `.vtt`, `.srt`, y luego cualquier `.<idioma>.vtt|srt` cuyo idioma empiece con `en`.
pub fn pick_subtitle(entries: &[String], stem: &str) -> Option<String> {
    let has = |n: &str| entries.iter().any(|e| e == n);
    for ext in ["en.vtt", "en.srt", "vtt", "srt"] {
        let name = format!("{stem}.{ext}");
        if has(&name) {
            return Some(name);
        }
    }
    let prefix = format!("{stem}.");
    let mut others: Vec<&String> = entries
        .iter()
        .filter(|e| {
            let Some(rest) = e.strip_prefix(&prefix) else { return false };
            let Some((lang, ext)) = rest.rsplit_once('.') else { return false };
            (ext == "vtt" || ext == "srt") && !lang.contains('.') && lang.to_ascii_lowercase().starts_with("en")
        })
        .collect();
    others.sort(); // orden estable entre variantes (en-GB, en-US, en-orig…)
    others.first().map(|s| s.to_string())
}

fn names_in(dir: &Path) -> Vec<String> {
    std::fs::read_dir(dir)
        .map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect())
        .unwrap_or_default()
}

/// Id de un enlace de YouTube canónico (`watch?v=<id>`).
fn youtube_id(url: &str) -> Option<&str> {
    let i = url.find("v=")? + 2;
    url.get(i..i + 11)
}

pub fn subtitles_cache(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_cache_dir().ok().map(|d| d.join("subs"))
}

/// Texto del subtítulo de un recurso: junto al archivo (o, si no hay, el generado por la app),
/// o en la caché si es un enlace de YouTube. Solo lee.
#[tauri::command]
pub async fn find_subtitles(app: AppHandle, media_path: String) -> Option<String> {
    let auto = if media_path.starts_with("http") { None } else { crate::whisper::auto_subtitle(&app, &media_path) };
    let (dir, stem) = if media_path.starts_with("http") {
        (subtitles_cache(&app)?, youtube_id(&media_path)?.to_string())
    } else {
        let p = Path::new(&media_path);
        (p.parent()?.to_path_buf(), p.file_stem()?.to_string_lossy().into_owned())
    };
    tauri::async_runtime::spawn_blocking(move || {
        let file = pick_subtitle(&names_in(&dir), &stem).map(|n| dir.join(n)).or(auto)?;
        let bytes = std::fs::read(file).ok()?;
        Some(String::from_utf8_lossy(&bytes).into_owned())
    })
    .await
    .ok()
    .flatten()
}

/// Qué archivos locales ya tienen subtítulos: junto al archivo, o generados con la hora de cada palabra
/// (los generados antes, solo por frase, cuentan como pendientes para regenerarlos).
#[tauri::command]
pub async fn has_subtitles(app: AppHandle, paths: Vec<String>) -> Vec<bool> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut dirs: std::collections::HashMap<std::path::PathBuf, Vec<String>> = Default::default();
        paths
            .iter()
            .map(|path| {
                let p = Path::new(path);
                let (Some(dir), Some(stem)) = (p.parent(), p.file_stem()) else { return false };
                let names = dirs.entry(dir.to_path_buf()).or_insert_with(|| names_in(dir));
                pick_subtitle(names, &stem.to_string_lossy()).is_some() || crate::whisper::auto_subtitle(&app, path)
                        .and_then(|f| std::fs::read_to_string(f).ok())
                        .is_some_and(|t| t.contains(crate::whisper::WORDS_MARK))
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(xs: &[&str]) -> Vec<String> {
        xs.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn elige_en_el_orden_pedido() {
        assert_eq!(pick_subtitle(&names(&["ep.srt", "ep.en.vtt"]), "ep").as_deref(), Some("ep.en.vtt"));
        assert_eq!(pick_subtitle(&names(&["ep.srt", "ep.en.srt"]), "ep").as_deref(), Some("ep.en.srt"));
        assert_eq!(pick_subtitle(&names(&["ep.srt", "ep.vtt"]), "ep").as_deref(), Some("ep.vtt"));
        assert_eq!(pick_subtitle(&names(&["ep.en-US.srt"]), "ep").as_deref(), Some("ep.en-US.srt"));
        assert_eq!(pick_subtitle(&names(&["ep.en-orig.vtt"]), "ep").as_deref(), Some("ep.en-orig.vtt"));
    }

    #[test]
    fn ignora_otros_idiomas_y_otros_archivos() {
        assert_eq!(pick_subtitle(&names(&["ep.es.vtt"]), "ep"), None);
        assert_eq!(pick_subtitle(&names(&["otro.en.vtt"]), "ep"), None);
        assert_eq!(pick_subtitle(&names(&["ep 2.en.vtt"]), "ep"), None);
        assert_eq!(pick_subtitle(&names(&["ep.mp4"]), "ep"), None);
    }

    #[test]
    fn id_de_youtube() {
        assert_eq!(youtube_id("https://www.youtube.com/watch?v=jNQXAC9IVRw"), Some("jNQXAC9IVRw"));
        assert_eq!(youtube_id("https://example.com"), None);
    }
}
