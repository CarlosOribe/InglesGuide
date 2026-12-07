//! Servidor HTTP local (solo 127.0.0.1) para lo que WebKitGTK ya no acepta desde la app.
//!
//! Desde WebKitGTK 2.54.4 el reproductor (GStreamer) solo abre http/https/file/blob/data, así que el
//! audio y el video por `asset://` fallan; y un iframe cargado desde `tauri://` no manda Referer, así
//! que YouTube responde "Error 153". Aquí se sirven los archivos de audio/video (con Range, que
//! WebKit exige) y una página puente que aloja el reproductor de YouTube con un origen http.
//! También los PDF: por `asset://` pdf.js no pide trozos y baja el archivo entero antes de mostrar
//! nada (8 s con uno de 139 MB); por aquí, con Range, la primera página sale en menos de 1 s.
//! Cada URL lleva un token aleatorio de la sesión: otra página del equipo no puede adivinarla.

use serde::Serialize;
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::OnceLock;
use std::thread;

#[derive(Clone, Serialize)]
pub struct ServerInfo {
    port: u16,
    token: String,
}

static SERVER: OnceLock<Result<ServerInfo, String>> = OnceLock::new();

/// Arranca el servidor la primera vez y devuelve dónde escucha.
#[tauri::command]
pub fn media_server() -> Result<ServerInfo, String> {
    SERVER.get_or_init(|| start().map_err(|e| format!("No se pudo abrir el servidor local: {e}"))).clone()
}

fn random_token() -> String {
    use std::hash::{BuildHasher, Hasher};
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_nanos();
    (0..2u8)
        .map(|i| {
            let mut h = std::collections::hash_map::RandomState::new().build_hasher(); // semilla aleatoria del sistema
            h.write_u8(i);
            h.write_u128(now);
            format!("{:016x}", h.finish())
        })
        .collect()
}

fn start() -> io::Result<ServerInfo> {
    let listener = TcpListener::bind("127.0.0.1:0")?;
    let info = ServerInfo { port: listener.local_addr()?.port(), token: random_token() };
    let shared = info.clone();
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let info = shared.clone();
            thread::spawn(move || {
                let _ = handle(stream, &info); // un cliente que corta a mitad (al buscar en el video) no es un error
            });
        }
    });
    Ok(info)
}

pub fn content_type(path: &str) -> Option<&'static str> {
    let ext = path.rsplit('.').next()?.to_ascii_lowercase();
    Some(match ext.as_str() {
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "mp4" => "video/mp4",
        "mkv" => "video/x-matroska",
        "webm" => "video/webm",
        _ => return None,
    })
}

/// `bytes=a-b`, `bytes=a-` o `bytes=-n` → (inicio, fin) inclusivos. Err si no se puede servir (416).
fn parse_range(header: &str, size: u64) -> Result<(u64, u64), ()> {
    let spec = header.trim().strip_prefix("bytes=").ok_or(())?;
    let (a, b) = spec.split(',').next().ok_or(())?.split_once('-').ok_or(())?;
    let (a, b) = (a.trim(), b.trim());
    let (start, end) = if a.is_empty() {
        let n: u64 = b.parse().map_err(|_| ())?;
        (size.saturating_sub(n), size.checked_sub(1).ok_or(())?)
    } else {
        let start: u64 = a.parse().map_err(|_| ())?;
        let end = if b.is_empty() { size.saturating_sub(1) } else { b.parse::<u64>().map_err(|_| ())?.min(size.saturating_sub(1)) };
        (start, end)
    };
    if size == 0 || start > end || start >= size { Err(()) } else { Ok((start, end)) }
}

fn percent_decode(s: &str) -> Option<String> {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'%' => {
                out.push(u8::from_str_radix(s.get(i + 1..i + 3)?, 16).ok()?);
                i += 3;
            }
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            c => {
                out.push(c);
                i += 1;
            }
        }
    }
    String::from_utf8(out).ok()
}

fn query_param(query: &str, key: &str) -> Option<String> {
    query.split('&').find_map(|kv| kv.split_once('=').filter(|(k, _)| *k == key).and_then(|(_, v)| percent_decode(v)))
}

fn write_head(out: &mut TcpStream, status: &str, headers: &[(&str, String)]) -> io::Result<()> {
    let mut head = format!("HTTP/1.1 {status}\r\nConnection: close\r\n");
    for (k, v) in headers {
        head.push_str(&format!("{k}: {v}\r\n"));
    }
    head.push_str("\r\n");
    out.write_all(head.as_bytes())
}

fn respond(out: &mut TcpStream, status: &str, headers: &[(&str, String)], body: &[u8]) -> io::Result<()> {
    let mut all = headers.to_vec();
    all.push(("Content-Length", body.len().to_string()));
    write_head(out, status, &all)?;
    out.write_all(body)
}

fn handle(mut stream: TcpStream, info: &ServerInfo) -> io::Result<()> {
    let mut reader = BufReader::new(stream.try_clone()?);
    let mut line = String::new();
    reader.read_line(&mut line)?;
    let mut parts = line.split_whitespace();
    let (method, target) = (parts.next().unwrap_or_default().to_string(), parts.next().unwrap_or_default().to_string());
    let mut range = None;
    let mut origin = None;
    for _ in 0..100 {
        let mut h = String::new();
        if reader.read_line(&mut h)? == 0 || h.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = h.split_once(':') {
            if k.trim().eq_ignore_ascii_case("range") {
                range = Some(v.trim().to_string());
            } else if k.trim().eq_ignore_ascii_case("origin") {
                origin = Some(v.trim().to_string());
            }
        }
    }
    let cors = cors_headers(origin.as_deref());
    if method == "OPTIONS" {
        return respond(&mut stream, "204 No Content", &cors, b"");
    }
    if method != "GET" && method != "HEAD" {
        return respond(&mut stream, "405 Method Not Allowed", &[], b"");
    }
    let (path, query) = target.split_once('?').unwrap_or((target.as_str(), ""));
    let Some(route) = path.strip_prefix('/').and_then(|p| p.strip_prefix(info.token.as_str())) else {
        return respond(&mut stream, "404 Not Found", &[], b"");
    };
    match route {
        "/media" => serve_media(&mut stream, query_param(query, "path"), range, method == "HEAD", cors),
        "/yt" => serve_youtube(&mut stream, query_param(query, "v"), info.port),
        _ => respond(&mut stream, "404 Not Found", &[], b""),
    }
}

/// pdf.js lee el PDF con fetch desde la app: solo el origen de la app recibe permiso (CORS).
fn cors_headers(origin: Option<&str>) -> Vec<(&'static str, String)> {
    match origin {
        Some(o) if o.starts_with("tauri://") || o == "http://tauri.localhost" => vec![
            ("Access-Control-Allow-Origin", o.to_string()),
            ("Access-Control-Allow-Headers", "Range".into()),
            ("Access-Control-Expose-Headers", "Accept-Ranges, Content-Range, Content-Length".into()),
            ("Vary", "Origin".into()),
        ],
        _ => vec![],
    }
}

fn served_type(path: &str) -> Option<&'static str> {
    content_type(path).or_else(|| path.to_ascii_lowercase().ends_with(".pdf").then_some("application/pdf"))
}

fn serve_media(out: &mut TcpStream, path: Option<String>, range: Option<String>, head: bool, cors: Vec<(&'static str, String)>) -> io::Result<()> {
    // Solo audio, video y PDF: el servidor nunca entrega otro tipo de archivo, aunque se conozca el token.
    let Some((path, mime)) = path.as_deref().and_then(|p| Some((p, served_type(p)?))) else {
        return respond(out, "403 Forbidden", &[], b"");
    };
    let Ok(mut file) = File::open(path) else { return respond(out, "404 Not Found", &[], b"") };
    let size = file.metadata()?.len();
    let (status, start, end) = match range {
        None => ("200 OK", 0, size.saturating_sub(1)),
        Some(r) => match parse_range(&r, size) {
            Ok((s, e)) => ("206 Partial Content", s, e),
            Err(()) => return respond(out, "416 Range Not Satisfiable", &[("Content-Range", format!("bytes */{size}"))], b""),
        },
    };
    let len = if size == 0 { 0 } else { end - start + 1 };
    let mut headers = vec![("Content-Type", mime.to_string()), ("Accept-Ranges", "bytes".into()), ("Content-Length", len.to_string())];
    headers.extend(cors);
    if status.starts_with("206") {
        headers.push(("Content-Range", format!("bytes {start}-{end}/{size}")));
    }
    write_head(out, status, &headers)?;
    if head || len == 0 {
        return Ok(());
    }
    file.seek(SeekFrom::Start(start))?;
    io::copy(&mut file.take(len), out)?;
    Ok(())
}

/// Página puente: aloja el reproductor de YouTube con origen http y reenvía los mensajes
/// entre la app (ytBridge.ts) y YouTube, sin tocar su contenido.
fn serve_youtube(out: &mut TcpStream, id: Option<String>, port: u16) -> io::Result<()> {
    let Some(id) = id.filter(|v| (6..=20).contains(&v.len()) && v.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')) else {
        return respond(out, "400 Bad Request", &[], b"");
    };
    let html = format!(
        r#"<!doctype html><html><head><meta charset="utf-8"><style>html,body,iframe{{margin:0;width:100%;height:100%;border:0;background:#000;overflow:hidden}}</style></head><body>
<iframe id="yt" src="https://www.youtube.com/embed/{id}?enablejsapi=1&disablekb=1&playsinline=1&rel=0&origin=http%3A%2F%2F127.0.0.1%3A{port}" title="Video de YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
<script>
const yt = document.getElementById("yt");
addEventListener("message", (e) => {{
  if (e.source === parent) yt.contentWindow.postMessage(e.data, "https://www.youtube.com");
  else if (e.source === yt.contentWindow) parent.postMessage(e.data, "*");
}});
</script></body></html>"#
    );
    respond(
        out,
        "200 OK",
        &[("Content-Type", "text/html; charset=utf-8".into()), ("Referrer-Policy", "strict-origin-when-cross-origin".into()), ("Cache-Control", "no-store".into())],
        html.as_bytes(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rangos() {
        assert_eq!(parse_range("bytes=0-99", 1000), Ok((0, 99)));
        assert_eq!(parse_range("bytes=500-", 1000), Ok((500, 999)));
        assert_eq!(parse_range("bytes=-100", 1000), Ok((900, 999)));
        assert_eq!(parse_range("bytes=900-5000", 1000), Ok((900, 999)));
        assert_eq!(parse_range("bytes=1000-", 1000), Err(()));
        assert_eq!(parse_range("bytes=5-2", 1000), Err(()));
        assert_eq!(parse_range("items=0-1", 1000), Err(()));
    }

    #[test]
    fn decodifica_rutas() {
        assert_eq!(percent_decode("%2Fhome%2Fa%20b%2FB%C3%A1sico.mp3").as_deref(), Some("/home/a b/Básico.mp3"));
        assert_eq!(query_param("x=1&path=%2Fa.mp3", "path").as_deref(), Some("/a.mp3"));
        assert_eq!(percent_decode("%zz"), None);
    }

    fn get(info: &ServerInfo, target: &str, range: Option<&str>) -> (String, Vec<u8>) {
        let mut s = TcpStream::connect(("127.0.0.1", info.port)).unwrap();
        let r = range.map(|r| format!("Range: {r}\r\n")).unwrap_or_default();
        write!(s, "GET {target} HTTP/1.1\r\nHost: x\r\n{r}\r\n").unwrap();
        let mut buf = Vec::new();
        s.read_to_end(&mut buf).unwrap();
        let split = buf.windows(4).position(|w| w == b"\r\n\r\n").unwrap();
        (String::from_utf8_lossy(&buf[..split]).into_owned(), buf[split + 4..].to_vec())
    }

    #[test]
    fn sirve_pdf_por_trozos_solo_al_origen_de_la_app() {
        let dir = tempfile::tempdir().unwrap();
        let pdf = dir.path().join("Guía (Básico).pdf");
        std::fs::write(&pdf, b"%PDF-1.4 cuerpo").unwrap();
        let info = start().unwrap();
        let target = format!("/{}/media?path={}", info.token, pdf.to_str().unwrap().bytes().map(|b| format!("%{b:02X}")).collect::<String>());
        let ask = |extra: &str, method: &str| {
            let mut s = TcpStream::connect(("127.0.0.1", info.port)).unwrap();
            write!(s, "{method} {target} HTTP/1.1\r\nHost: x\r\n{extra}\r\n").unwrap();
            let mut buf = String::new();
            s.read_to_string(&mut buf).unwrap();
            buf
        };
        let r = ask("Origin: tauri://localhost\r\nRange: bytes=0-3\r\n", "GET");
        assert!(r.starts_with("HTTP/1.1 206") && r.contains("Content-Type: application/pdf") && r.ends_with("%PDF"), "{r}");
        assert!(r.contains("Access-Control-Allow-Origin: tauri://localhost") && r.contains("Access-Control-Expose-Headers: Accept-Ranges, Content-Range"), "{r}");
        let pre = ask("Origin: tauri://localhost\r\nAccess-Control-Request-Headers: range\r\n", "OPTIONS");
        assert!(pre.starts_with("HTTP/1.1 204") && pre.contains("Access-Control-Allow-Headers: Range"), "{pre}");
        assert!(!ask("Origin: https://example.com\r\n", "GET").contains("Access-Control"));
        // whisper sigue sin aceptar PDF.
        assert!(content_type(pdf.to_str().unwrap()).is_none());
    }

    #[test]
    fn sirve_audio_con_rangos_y_rechaza_lo_demas() {
        let dir = tempfile::tempdir().unwrap();
        let audio = dir.path().join("Clase 1 (Básico).mp3");
        std::fs::write(&audio, b"0123456789").unwrap();
        std::fs::write(dir.path().join("notas.txt"), b"secreto").unwrap();
        let info = start().unwrap();
        let enc = |p: &std::path::Path| p.to_str().unwrap().bytes().map(|b| format!("%{b:02X}")).collect::<String>();
        let t = &info.token;

        let (h, body) = get(&info, &format!("/{t}/media?path={}", enc(&audio)), Some("bytes=2-5"));
        assert!(h.starts_with("HTTP/1.1 206"), "{h}");
        assert!(h.contains("Content-Range: bytes 2-5/10") && h.contains("Content-Type: audio/mpeg"), "{h}");
        assert_eq!(body, b"2345");

        let (h, body) = get(&info, &format!("/{t}/media?path={}", enc(&audio)), None);
        assert!(h.starts_with("HTTP/1.1 200"), "{h}");
        assert_eq!(body, b"0123456789");

        assert!(get(&info, &format!("/{t}/media?path={}", enc(&dir.path().join("notas.txt"))), None).0.starts_with("HTTP/1.1 403"));
        assert!(!h.contains("Access-Control"), "sin Origin de la app no hay CORS: {h}");
        assert!(get(&info, &format!("/otro-token/media?path={}", enc(&audio)), None).0.starts_with("HTTP/1.1 404"));
        assert!(get(&info, &format!("/{t}/media?path={}", enc(&audio)), Some("bytes=50-")).0.starts_with("HTTP/1.1 416"));
    }

    #[test]
    fn pagina_puente_de_youtube() {
        let info = start().unwrap();
        let (h, body) = get(&info, &format!("/{}/yt?v=l0Xtt9WpHVY", info.token), None);
        let body = String::from_utf8(body).unwrap();
        assert!(h.starts_with("HTTP/1.1 200"), "{h}");
        assert!(body.contains("youtube.com/embed/l0Xtt9WpHVY?") && body.contains(&format!("origin=http%3A%2F%2F127.0.0.1%3A{}", info.port)));
        assert!(get(&info, &format!("/{}/yt?v=<script>", info.token), None).0.starts_with("HTTP/1.1 400"));
    }
}
