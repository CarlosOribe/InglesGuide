//! Portadas para las tapas de Hoy: primera página de un PDF, un cuadro de un video, la carátula de un
//! audio o la miniatura de YouTube. Se generan una vez en la caché de la app; los archivos no se tocan.

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::{AppHandle, Manager};

const WIDTH: &str = "480";

/// Clase de archivo según la extensión o el enlace.
#[derive(Debug, PartialEq)]
enum Source<'a> {
    Pdf,
    Video,
    Audio,
    Youtube(&'a str),
}

fn source(path: &str) -> Option<Source<'_>> {
    if path.starts_with("http") {
        let i = path.find("v=")? + 2;
        let id = path.get(i..i + 11)?;
        return id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_').then_some(Source::Youtube(id));
    }
    let ext = path.rsplit('.').next()?.to_ascii_lowercase();
    match ext.as_str() {
        "pdf" => Some(Source::Pdf),
        "mp4" | "mkv" | "webm" => Some(Source::Video),
        "mp3" | "m4a" => Some(Source::Audio),
        _ => None,
    }
}

fn quiet(mut cmd: Command) -> bool {
    cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).status().is_ok_and(|s| s.success())
}

fn ffmpeg_frame(input: &str, at: Option<&str>, out: &Path) -> bool {
    let mut cmd = Command::new("ffmpeg");
    cmd.args(["-nostdin", "-loglevel", "error", "-y"]);
    if let Some(at) = at {
        cmd.args(["-ss", at]);
    }
    cmd.arg("-i").arg(input).args(["-an", "-frames:v", "1", "-vf", &format!("scale={WIDTH}:-2"), "-q:v", "4"]).arg(out);
    quiet(cmd) && out.is_file()
}

fn make(src: &Source, input: &str, out: &Path) -> bool {
    match src {
        Source::Pdf => {
            let mut cmd = Command::new("pdftoppm");
            cmd.args(["-jpeg", "-f", "1", "-l", "1", "-singlefile", "-scale-to", WIDTH]).arg(input).arg(out.with_extension(""));
            quiet(cmd) && out.is_file()
        }
        Source::Video => ffmpeg_frame(input, Some("60"), out) || ffmpeg_frame(input, Some("1"), out),
        Source::Audio => ffmpeg_frame(input, None, out), // la carátula incrustada, si la hay
        Source::Youtube(id) => {
            let mut cmd = Command::new("curl");
            cmd.args(["-sL", "--fail", "-m", "15", "-o"]).arg(out).arg(format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"));
            quiet(cmd) && out.is_file()
        }
    }
}

/// Ruta de la portada (jpg) de un recurso, o None si no tiene. La primera vez la genera.
#[tauri::command]
pub async fn cover_art(app: AppHandle, path: String) -> Option<String> {
    let dir: PathBuf = app.path().app_cache_dir().ok()?.join("covers");
    tauri::async_runtime::spawn_blocking(move || {
        let src = source(&path)?;
        std::fs::create_dir_all(&dir).ok()?;
        let stem = crate::whisper::auto_name(&path);
        let stem = stem.trim_end_matches(".vtt");
        let out = dir.join(format!("{stem}.jpg"));
        let none = dir.join(format!("{stem}.none")); // ya se intentó y no hay imagen
        if !out.is_file() && !none.is_file() {
            let local = !matches!(src, Source::Youtube(_));
            if local && !Path::new(&path).is_file() {
                return None; // falta el archivo: se reintenta cuando vuelva
            }
            if !make(&src, &path, &out) {
                let _ = std::fs::remove_file(&out);
                if local {
                    let _ = std::fs::write(&none, b"");
                }
                return None;
            }
        }
        if !out.is_file() {
            return None;
        }
        app.asset_protocol_scope().allow_file(&out).ok()?;
        Some(out.to_string_lossy().into_owned())
    })
    .await
    .ok()
    .flatten()
}

/// «Pages: 198» de pdfinfo, o la duración en segundos de ffprobe.
fn parse_extent(out: &str) -> Option<f64> {
    let v = out.lines().find_map(|l| l.strip_prefix("Pages:")).unwrap_or(out);
    v.trim().parse::<f64>().ok().filter(|n| n.is_finite() && *n > 0.0)
}

/// Tamaño de un archivo sin abrirlo: páginas de un PDF o segundos de un audio o video.
#[tauri::command]
pub async fn media_extent(path: String) -> Option<f64> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = match source(&path)? {
            Source::Pdf => Command::new("pdfinfo"),
            Source::Video | Source::Audio => {
                let mut c = Command::new("ffprobe");
                c.args(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0"]);
                c
            }
            Source::Youtube(_) => return None,
        };
        let out = cmd.arg(&path).stdin(Stdio::null()).stderr(Stdio::null()).output().ok()?;
        parse_extent(&String::from_utf8_lossy(&out.stdout))
    })
    .await
    .ok()
    .flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lee_paginas_y_duracion() {
        assert_eq!(parse_extent("Title: x\nPages:           198\nEncrypted: no\n"), Some(198.0));
        assert_eq!(parse_extent("67.822625\n"), Some(67.822625));
        assert_eq!(parse_extent("N/A\n"), None);
        assert_eq!(parse_extent(""), None);
    }

    #[test]
    fn clase_por_extension_o_enlace() {
        assert_eq!(source("/a/Libro.PDF"), Some(Source::Pdf));
        assert_eq!(source("/a/ep.mkv"), Some(Source::Video));
        assert_eq!(source("/a/track.mp3"), Some(Source::Audio));
        assert_eq!(source("https://www.youtube.com/watch?v=jNQXAC9IVRw"), Some(Source::Youtube("jNQXAC9IVRw")));
        assert_eq!(source("https://www.youtube.com/watch?v=x/../../a"), None);
        assert_eq!(source("/a/notas.txt"), None);
    }

    #[test]
    #[ignore = "usa pdftoppm y ffmpeg del sistema"]
    fn genera_portadas_reales() {
        let dir = tempfile::tempdir().unwrap();
        let wav = dir.path().join("v.mp4");
        assert!(quiet({
            let mut c = Command::new("ffmpeg");
            c.args(["-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=d=3:s=320x240", "-pix_fmt", "yuv420p"]).arg(&wav);
            c
        }));
        let out = dir.path().join("v.jpg");
        assert!(make(&Source::Video, wav.to_str().unwrap(), &out));
    }
}
