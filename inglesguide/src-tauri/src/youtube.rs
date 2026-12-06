//! YouTube con yt-dlp: consultar un enlace, descargar (de a una) y bajar solo subtítulos.
//! La app solo escribe en su carpeta de descargas y en su caché.

use serde::Serialize;
use serde_json::Value;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager};

const FORMAT: &str = "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]";
const SUB_ARGS: [&str; 7] = ["--write-subs", "--write-auto-subs", "--sub-langs", "en,en-orig", "--sub-format", "vtt", "--no-warnings"];
const PROGRESS: &str = "download:IGP %(progress._percent_str)s|%(info.playlist_index)s|%(info.n_entries)s|%(info.title)s";
const LOOSE: &str = "Videos sueltos";

static RUNNING: Mutex<Option<Child>> = Mutex::new(None);
static CANCELLED: AtomicBool = AtomicBool::new(false);

#[derive(Serialize, Debug, PartialEq)]
pub struct Entry {
    pub id: String,
    pub title: String,
}

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Probe {
    pub title: String,
    pub playlist: bool,
    pub entries: Vec<Entry>,
    pub approx_bytes: Option<u64>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Progress {
    pub title: String,
    pub percent: f32,
    pub index: u32,
    pub count: u32,
}

#[derive(Serialize, Clone)]
struct Done {
    folder: String,
    files: Vec<String>,
    failed: Vec<String>,
}

#[derive(Serialize, Clone)]
struct Failure {
    message: String,
}

fn str_of(v: &Value, k: &str) -> String {
    v.get(k).and_then(Value::as_str).unwrap_or_default().to_string()
}

/// Lo que importa de `yt-dlp -J --flat-playlist`.
pub fn probe_from_json(v: &Value) -> Probe {
    if v.get("_type").and_then(Value::as_str) == Some("playlist") {
        let entries = v
            .get("entries")
            .and_then(Value::as_array)
            .map(|es| es.iter().map(|e| Entry { id: str_of(e, "id"), title: str_of(e, "title") }).filter(|e| !e.id.is_empty()).collect())
            .unwrap_or_default();
        return Probe { title: str_of(v, "title"), playlist: true, entries, approx_bytes: None };
    }
    let size = |f: &Value| f.get("filesize").or_else(|| f.get("filesize_approx")).and_then(Value::as_u64);
    let approx_bytes = v
        .get("requested_formats")
        .and_then(Value::as_array)
        .map(|fs| fs.iter().filter_map(size).sum::<u64>())
        .filter(|n| *n > 0)
        .or_else(|| size(v));
    Probe { title: str_of(v, "title"), playlist: false, entries: vec![Entry { id: str_of(v, "id"), title: str_of(v, "title") }], approx_bytes }
}

/// Una línea de progreso de nuestra plantilla (`IGP <pct>|<i>|<n>|<título>`).
pub fn parse_progress(line: &str) -> Option<Progress> {
    let rest = line.trim_start().strip_prefix("IGP ")?;
    let mut parts = rest.splitn(4, '|');
    let percent = parts.next()?.trim().trim_end_matches('%').trim().parse().ok()?;
    let num = |s: Option<&str>| s.and_then(|x| x.trim().parse().ok()).unwrap_or(1);
    let index = num(parts.next());
    let count = num(parts.next());
    // Mientras baja los subtítulos yt-dlp no conoce el título: escribe "NA".
    let title = parts.next().unwrap_or_default().trim();
    Some(Progress { title: if title == "NA" { String::new() } else { title.to_string() }, percent, index, count })
}

/// Nombre de carpeta seguro para el título de una lista.
pub fn sanitize_folder(name: &str) -> String {
    let clean: String = name.chars().map(|c| if c == '/' || c == '\0' { '-' } else { c }).collect();
    let clean = clean.trim().trim_matches('.').trim();
    if clean.is_empty() { "Lista de YouTube".into() } else { clean.into() }
}

fn is_partial(name: &str) -> bool {
    if name.ends_with(".part") || name.ends_with(".ytdl") || name.contains(".part-Frag") {
        return true;
    }
    // Pistas intermedias antes de unir audio y video: `título.f137.mp4`, `título.f140.m4a`.
    name.split('.').any(|seg| seg.len() > 1 && seg.starts_with('f') && seg[1..].chars().all(|c| c.is_ascii_digit()))
}

/// Borra los restos de una descarga a medias, solo en `dir` (sin entrar en subcarpetas).
pub fn cleanup_partials(dir: &Path) {
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        if e.file_type().map(|t| t.is_file()).unwrap_or(false) && is_partial(&e.file_name().to_string_lossy()) {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

/// Mensaje para la interfaz a partir de stderr de yt-dlp.
pub fn classify_error(stderr: &str) -> String {
    if stderr.contains("Requested format is not available") || stderr.contains("n challenge solving failed") {
        return "yt-dlp-viejo".into();
    }
    stderr.lines().find(|l| l.starts_with("ERROR:")).map(|l| l.trim_start_matches("ERROR:").trim().to_string()).unwrap_or_else(|| "La descarga falló".into())
}

/// Ids de los videos que fallaron en una lista (`ERROR: [youtube] <id>: …`).
fn failed_ids(stderr: &str) -> Vec<String> {
    stderr
        .lines()
        .filter_map(|l| l.strip_prefix("ERROR: [youtube] "))
        .filter_map(|l| l.split_once(':').map(|(id, _)| id.trim().to_string()))
        .filter(|id| id.len() == 11)
        .collect()
}

fn yt_dlp() -> Command {
    let mut c = Command::new("yt-dlp");
    c.stdin(Stdio::null());
    c
}

fn not_installed(e: std::io::Error) -> String {
    if e.kind() == std::io::ErrorKind::NotFound { "yt-dlp-no-instalado".into() } else { e.to_string() }
}

fn root(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().video_dir().map(|d| d.join("InglesGuide")).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn yt_download_root(app: AppHandle) -> Result<String, String> {
    root(&app).map(|p| p.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn yt_probe(url: String) -> Result<Probe, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let out = yt_dlp().args(["-J", "--flat-playlist", "--no-warnings", "-f", FORMAT, &url]).output().map_err(not_installed)?;
        if !out.status.success() {
            return Err(classify_error(&String::from_utf8_lossy(&out.stderr)));
        }
        let v: Value = serde_json::from_slice(&out.stdout).map_err(|e| e.to_string())?;
        Ok(probe_from_json(&v))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Descarga en un hilo; avisa con `yt-progress`, y al final `yt-done` o `yt-error`.
#[tauri::command]
pub fn yt_download(app: AppHandle, url: String, playlist_title: Option<String>) -> Result<(), String> {
    let mut running = RUNNING.lock().map_err(|e| e.to_string())?;
    if running.is_some() {
        return Err("ocupado".into());
    }
    let folder = root(&app)?.join(playlist_title.as_deref().map(sanitize_folder).unwrap_or_else(|| LOOSE.into()));
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    let name = if playlist_title.is_some() { "%(playlist_index)03d - %(title)s.%(ext)s" } else { "%(title)s.%(ext)s" };
    let mut cmd = yt_dlp();
    cmd.args(["--newline", "--no-colors", "--progress", "--progress-template", PROGRESS, "-f", FORMAT, "--merge-output-format", "mp4"])
        .args(SUB_ARGS)
        .args(["--print", "after_move:filepath", "-P"])
        .arg(&folder)
        .args(["-o", name])
        .arg(if playlist_title.is_some() { "--ignore-errors" } else { "--no-playlist" })
        .arg(&url)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(not_installed)?;
    let stdout = child.stdout.take().ok_or("sin salida")?;
    let stderr = child.stderr.take().ok_or("sin salida")?;
    *running = Some(child);
    CANCELLED.store(false, Ordering::SeqCst);
    drop(running);

    let err_reader = std::thread::spawn(move || {
        let mut s = String::new();
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            s.push_str(&line);
            s.push('\n');
        }
        s
    });
    std::thread::spawn(move || {
        let mut files = Vec::new();
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if let Some(p) = parse_progress(&line) {
                let _ = app.emit("yt-progress", p);
            } else if line.starts_with('/') && Path::new(&line).is_file() {
                files.push(line);
            }
        }
        let status = RUNNING.lock().ok().and_then(|mut r| r.take()).and_then(|mut c| c.wait().ok());
        let stderr = err_reader.join().unwrap_or_default();
        let cancelled = CANCELLED.swap(false, Ordering::SeqCst);
        if cancelled || files.is_empty() {
            cleanup_partials(&folder);
            let message = if cancelled { "cancelado".into() } else if status.is_some_and(|s| s.success()) { "No se descargó ningún video".into() } else { classify_error(&stderr) };
            let _ = app.emit("yt-error", Failure { message });
        } else {
            cleanup_partials(&folder);
            let _ = app.emit("yt-done", Done { folder: folder.to_string_lossy().into_owned(), files, failed: failed_ids(&stderr) });
        }
    });
    Ok(())
}

#[tauri::command]
pub fn yt_cancel() {
    if let Ok(mut r) = RUNNING.lock() {
        if let Some(child) = r.as_mut() {
            CANCELLED.store(true, Ordering::SeqCst);
            let _ = child.kill();
        }
    }
}

/// Baja solo los subtítulos en inglés de un video a la caché (modo enlace). true si quedó alguno.
#[tauri::command]
pub async fn yt_fetch_subs(app: AppHandle, video_id: String) -> Result<bool, String> {
    let dir = crate::subs::subtitles_cache(&app).ok_or("sin caché")?;
    tauri::async_runtime::spawn_blocking(move || {
        if video_id.len() != 11 || !video_id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
            return Err("id de video inválido".to_string());
        }
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let url = format!("https://www.youtube.com/watch?v={video_id}");
        yt_dlp().args(["--skip-download"]).args(SUB_ARGS).arg("-o").arg(dir.join("%(id)s.%(ext)s")).arg(&url).output().map_err(not_installed)?;
        let names: Vec<String> = std::fs::read_dir(&dir).map(|rd| rd.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect()).unwrap_or_default();
        Ok(crate::subs::pick_subtitle(&names, &video_id).is_some())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::fs;

    #[test]
    fn lee_el_progreso() {
        assert_eq!(parse_progress("IGP  42.5%|3|10|Clase 1"), Some(Progress { title: "Clase 1".into(), percent: 42.5, index: 3, count: 10 }));
        assert_eq!(parse_progress("IGP 100%|NA|NA|X"), Some(Progress { title: "X".into(), percent: 100.0, index: 1, count: 1 }));
        assert_eq!(parse_progress("IGP 7.0%|1|1|Título | con barra").unwrap().title, "Título | con barra");
        assert_eq!(parse_progress("IGP   0.0%|NA|NA|NA").unwrap().title, "");
        assert_eq!(parse_progress("[download] Destination: x.mp4"), None);
        assert_eq!(parse_progress("/home/u/Vídeos/x.mp4"), None);
    }

    #[test]
    fn limpia_restos_solo_en_la_carpeta_destino() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path().join("Lista");
        let sibling = tmp.path().join("Otra");
        fs::create_dir_all(&dir).unwrap();
        fs::create_dir_all(&sibling).unwrap();
        for n in ["a.mp4.part", "a.f137.mp4", "a.f140.m4a", "a.ytdl", "a.mp4.part-Frag3", "b.mp4", "b.en.vtt", "fútbol fácil.mp4"] {
            fs::write(dir.join(n), b"x").unwrap();
        }
        fs::write(sibling.join("c.part"), b"x").unwrap();
        cleanup_partials(&dir);
        let mut left: Vec<String> = fs::read_dir(&dir).unwrap().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        left.sort();
        assert_eq!(left, ["b.en.vtt", "b.mp4", "fútbol fácil.mp4"]);
        assert!(sibling.join("c.part").exists());
    }

    #[test]
    fn clasifica_errores() {
        assert_eq!(classify_error("ERROR: [youtube] x: Requested format is not available. Use --list-formats"), "yt-dlp-viejo");
        assert_eq!(classify_error("WARNING: a\nERROR: [youtube] abc: Video unavailable"), "[youtube] abc: Video unavailable");
        assert_eq!(classify_error(""), "La descarga falló");
    }

    #[test]
    fn ids_que_fallaron() {
        let err = "ERROR: [youtube] jNQXAC9IVRw: Private video\nWARNING: x\nERROR: [youtube] l0Xtt9WpHVY: Video unavailable\n";
        assert_eq!(failed_ids(err), ["jNQXAC9IVRw", "l0Xtt9WpHVY"]);
    }

    #[test]
    fn nombres_de_carpeta() {
        assert_eq!(sanitize_folder("Curso A/B "), "Curso A-B");
        assert_eq!(sanitize_folder("  "), "Lista de YouTube");
        assert_eq!(sanitize_folder(".."), "Lista de YouTube");
    }

    #[test]
    fn interpreta_la_consulta() {
        let list = json!({"_type":"playlist","title":"Curso","entries":[{"id":"aaaaaaaaaaa","title":"Uno"},{"id":"bbbbbbbbbbb","title":"Dos"}]});
        let p = probe_from_json(&list);
        assert!(p.playlist);
        assert_eq!(p.entries.len(), 2);
        assert_eq!(p.approx_bytes, None);
        let one = json!({"id":"jNQXAC9IVRw","title":"Me at the zoo","requested_formats":[{"filesize":1000},{"filesize_approx":500}]});
        let p = probe_from_json(&one);
        assert!(!p.playlist);
        assert_eq!(p.entries, [Entry { id: "jNQXAC9IVRw".into(), title: "Me at the zoo".into() }]);
        assert_eq!(p.approx_bytes, Some(1500));
    }

    #[test]
    #[ignore = "usa la red y yt-dlp reales"]
    fn probe_real() {
        let out = Command::new("yt-dlp").args(["-J", "--flat-playlist", "--no-warnings", "-f", FORMAT, "https://www.youtube.com/watch?v=jNQXAC9IVRw"]).output().unwrap();
        let p = probe_from_json(&serde_json::from_slice(&out.stdout).unwrap());
        assert_eq!(p.title, "Me at the zoo");
        assert!(p.approx_bytes.unwrap() > 100_000);
    }
}
