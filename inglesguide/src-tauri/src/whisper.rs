//! Subtítulos automáticos: ffmpeg saca el audio y whisper.cpp (`whisper-cli`) lo transcribe en inglés.
//! Todo queda en la carpeta de datos de la app; los archivos del usuario no se tocan.

use serde::Serialize;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const MODEL_FILE: &str = "ggml-small.en.bin";
const MODEL_URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin";
const MODEL_BYTES: u64 = 487_614_201;
/// Marca de los subtítulos generados: la interfaz los presenta como «Subtítulos automáticos».
pub const AUTO_MARK: &str = "NOTE InglesGuide: subtítulos automáticos";

static CHILD: Mutex<Option<Child>> = Mutex::new(None);
static BUSY: AtomicBool = AtomicBool::new(false);
static CANCELLED: AtomicBool = AtomicBool::new(false);

#[derive(Serialize, Clone)]
struct Progress {
    path: String,
    /// "modelo" (descarga, una sola vez), "audio" o "texto".
    phase: &'static str,
    percent: u8,
}

#[derive(Serialize, Clone)]
struct Outcome {
    path: String,
    message: String,
}

fn data_dir(app: &AppHandle, sub: &str) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join(sub))
}

/// Nombre estable del subtítulo generado para una ruta (FNV-1a: no cambia entre versiones de Rust).
pub fn auto_name(media_path: &str) -> String {
    let h = media_path.bytes().fold(0xcbf29ce484222325u64, |h, b| (h ^ b as u64).wrapping_mul(0x100000001b3));
    format!("{h:016x}.vtt")
}

/// Subtítulo generado para `media_path`, si existe.
pub fn auto_subtitle(app: &AppHandle, media_path: &str) -> Option<PathBuf> {
    Some(data_dir(app, "subtitulos")?.join(auto_name(media_path))).filter(|p| p.is_file())
}

/// Quita los bloques que no son habla («[speaking Spanish]», «(music)») y marca el archivo como automático.
pub fn clean_vtt(vtt: &str) -> String {
    let mut out = format!("WEBVTT\n\n{AUTO_MARK}\n");
    for block in vtt.replace('\r', "").split("\n\n") {
        let lines: Vec<&str> = block.lines().collect();
        let Some(at) = lines.iter().position(|l| l.contains("-->")) else { continue };
        let text: Vec<&str> = lines[at + 1..].iter().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
        let joined = text.join(" ");
        let noise = (joined.starts_with('[') && joined.ends_with(']')) || (joined.starts_with('(') && joined.ends_with(')'));
        if text.is_empty() || noise {
            continue;
        }
        out.push_str(&format!("\n{}\n{}\n", lines[at], text.join("\n")));
    }
    out
}

/// Avance de `whisper-cli -pp`: «whisper_print_progress_callback: progress =  42%».
fn parse_percent(line: &str) -> Option<u8> {
    line.split("progress =").nth(1)?.trim().trim_end_matches('%').parse().ok()
}

#[tauri::command]
pub fn subs_model_ready(app: AppHandle) -> bool {
    data_dir(&app, "modelos").is_some_and(|d| d.join(MODEL_FILE).is_file())
}

/// Genera en un hilo; avisa con `subs-progress`, y al final `subs-done` o `subs-error`.
#[tauri::command]
pub fn subs_generate(app: AppHandle, media_path: String) -> Result<(), String> {
    if crate::media::content_type(&media_path).is_none() || !Path::new(&media_path).is_file() {
        return Err("Solo se pueden generar subtítulos de un audio o video local".into());
    }
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err("ocupado".into());
    }
    CANCELLED.store(false, Ordering::SeqCst);
    std::thread::spawn(move || {
        let result = generate(&app, &media_path);
        BUSY.store(false, Ordering::SeqCst);
        match result {
            Ok(()) => app.emit("subs-done", Outcome { path: media_path, message: String::new() }),
            Err(message) => app.emit("subs-error", Outcome { path: media_path, message }),
        }
        .ok();
    });
    Ok(())
}

fn generate(app: &AppHandle, media_path: &str) -> Result<(), String> {
    let progress = |phase, percent| {
        app.emit("subs-progress", Progress { path: media_path.to_string(), phase, percent }).ok();
    };
    let models = data_dir(app, "modelos").ok_or("sin carpeta de datos")?;
    let out_dir = data_dir(app, "subtitulos").ok_or("sin carpeta de datos")?;
    let tmp = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("whisper");
    for d in [&models, &out_dir, &tmp] {
        std::fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    let model = models.join(MODEL_FILE);
    if !model.is_file() {
        download_model(&model, &progress)?;
    }

    let stem = tmp.join(auto_name(media_path).trim_end_matches(".vtt"));
    let wav = stem.with_extension("wav");
    let vtt = stem.with_extension("vtt");
    let result = (|| {
        progress("audio", 0);
        let mut ffmpeg = Command::new("ffmpeg");
        ffmpeg.args(["-nostdin", "-loglevel", "error", "-y", "-i"]).arg(media_path).args(["-vn", "-ar", "16000", "-ac", "1"]).arg(&wav);
        run(ffmpeg, "ffmpeg-no-instalado", |_| {})?;

        progress("texto", 0);
        let threads = std::thread::available_parallelism().map(|n| n.get().saturating_sub(2).max(1)).unwrap_or(4);
        let mut whisper = Command::new("whisper-cli");
        whisper.arg("-m").arg(&model).arg("-f").arg(&wav).args(["-l", "en", "-t", &threads.to_string(), "-pp", "-np", "-ovtt", "-of"]).arg(&stem);
        run(whisper, "whisper-no-instalado", |line| {
            if let Some(p) = parse_percent(line) {
                progress("texto", p);
            }
        })?;
        let text = std::fs::read_to_string(&vtt).map_err(|e| e.to_string())?;
        // Se escribe aparte y se renombra: nunca queda un subtítulo a medias.
        let part = out_dir.join(format!("{}.part", auto_name(media_path)));
        std::fs::write(&part, clean_vtt(&text)).map_err(|e| e.to_string())?;
        std::fs::rename(&part, out_dir.join(auto_name(media_path))).map_err(|e| e.to_string())
    })();
    let _ = std::fs::remove_file(&wav);
    let _ = std::fs::remove_file(&vtt);
    result
}

fn download_model(model: &Path, progress: &(impl Fn(&'static str, u8) + Sync)) -> Result<(), String> {
    let part = model.with_extension("bin.part");
    progress("modelo", 0);
    let done = Arc::new(AtomicBool::new(false));
    let watcher = {
        let (done, part) = (done.clone(), part.clone());
        // El avance se mide por el tamaño del archivo que va bajando curl.
        move |progress: &(dyn Fn(&'static str, u8) + Sync)| {
            while !done.load(Ordering::SeqCst) {
                let size = std::fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
                progress("modelo", (size * 100 / MODEL_BYTES).min(99) as u8);
                std::thread::sleep(Duration::from_millis(500));
            }
        }
    };
    let mut curl = Command::new("curl");
    curl.args(["-sL", "--fail", "-o"]).arg(&part).arg(MODEL_URL);
    let result = std::thread::scope(|s| {
        s.spawn(|| watcher(progress));
        let r = run(curl, "curl-no-instalado", |_| {});
        done.store(true, Ordering::SeqCst);
        r
    });
    // shortcut: solo se comprueba el tamaño, no el hash; agregar sha256 si se cambia de origen del modelo.
    let size = std::fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
    if result.is_err() || size != MODEL_BYTES {
        let _ = std::fs::remove_file(&part);
        return result.and(Err("No se pudo descargar el modelo de voz. Revisa la conexión y vuelve a intentar".into()));
    }
    std::fs::rename(&part, model).map_err(|e| e.to_string())
}

/// Corre un programa leyendo su stderr línea a línea; se puede cancelar con `subs_cancel`.
fn run(mut cmd: Command, missing: &str, mut on_line: impl FnMut(&str)) -> Result<(), String> {
    let mut slot = CHILD.lock().map_err(|e| e.to_string())?;
    if CANCELLED.load(Ordering::SeqCst) {
        return Err("cancelado".into());
    }
    let mut child = cmd.stdout(Stdio::null()).stderr(Stdio::piped()).spawn().map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound { missing.to_string() } else { e.to_string() }
    })?;
    let stderr = child.stderr.take().ok_or("sin salida")?;
    *slot = Some(child);
    drop(slot);

    let mut tail = Vec::new();
    for line in BufReader::new(stderr).split(b'\n').map_while(Result::ok) {
        let line = String::from_utf8_lossy(&line).replace('\r', "");
        on_line(&line);
        tail.push(line);
        if tail.len() > 5 {
            tail.remove(0);
        }
    }
    let status = CHILD.lock().ok().and_then(|mut c| c.take()).and_then(|mut c| c.wait().ok());
    if CANCELLED.load(Ordering::SeqCst) {
        Err("cancelado".into())
    } else if status.is_some_and(|s| s.success()) {
        Ok(())
    } else {
        Err(tail.join("\n").trim().to_string())
    }
}

#[tauri::command]
pub fn subs_cancel() {
    CANCELLED.store(true, Ordering::SeqCst);
    if let Ok(mut c) = CHILD.lock()
        && let Some(child) = c.as_mut()
    {
        let _ = child.kill();
    }
}

/// Al cerrar la app no queda una transcripción corriendo sola.
pub fn kill_running() {
    if BUSY.load(Ordering::SeqCst) {
        subs_cancel();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nombre_estable_por_ruta() {
        assert_eq!(auto_name("/a/b.mp3"), auto_name("/a/b.mp3"));
        assert_ne!(auto_name("/a/b.mp3"), auto_name("/a/c.mp3"));
        assert!(auto_name("/a/b.mp3").ends_with(".vtt") && auto_name("/a/b.mp3").len() == 20);
    }

    #[test]
    fn limpia_lo_que_no_es_habla() {
        let vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n List 2\n\n00:00:02.000 --> 00:00:04.000\n [speaking Spanish]\n\n00:00:04.000 --> 00:00:06.000\n (speaks in foreign language)\n\n00:00:06.000 --> 00:00:08.000\n She's a teacher.\n";
        let out = clean_vtt(vtt);
        assert!(out.starts_with("WEBVTT\n\n") && out.contains(AUTO_MARK));
        assert!(out.contains("00:00:00.000 --> 00:00:02.000\nList 2\n"));
        assert!(out.contains("00:00:06.000 --> 00:00:08.000\nShe's a teacher.\n"));
        assert!(!out.contains("Spanish") && !out.contains("foreign"));
    }

    #[test]
    fn lee_el_avance() {
        assert_eq!(parse_percent("whisper_print_progress_callback: progress =  42%"), Some(42));
        assert_eq!(parse_percent("whisper_init_from_file: loading model"), None);
    }
}
