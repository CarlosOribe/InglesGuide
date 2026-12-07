//! Abrir Anki y hablar con AnkiConnect (complemento 2055492159) sin dependencias extra.
//! Lectura e interfaz (`version`, `deckNames`, `guiDeckOverview`) y una sola escritura:
//! `addNote`, cuando el usuario captura una palabra o frase del reproductor.

use serde_json::{json, Value};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::process::Command;
use std::time::{Duration, Instant};

const ANKI_CONNECT: ([u8; 4], u16) = ([127, 0, 0, 1], 8765);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(1);
const READ_TIMEOUT: Duration = Duration::from_secs(3);
/// Cuánto se espera a que Anki arranque antes de rendirse con el mazo (Anki igual queda abierto).
const STARTUP_WAIT: Duration = Duration::from_secs(15);

fn addr() -> SocketAddr {
    SocketAddr::from(ANKI_CONNECT)
}

fn request_bytes(action: &str, params: &Value) -> Vec<u8> {
    let body = json!({ "action": action, "params": params, "version": 6 }).to_string();
    format!(
        "POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    )
    .into_bytes()
}

fn parse_response(raw: &[u8]) -> Result<Value, String> {
    let text = String::from_utf8_lossy(raw);
    let body = text.split_once("\r\n\r\n").map(|(_, b)| b).ok_or("respuesta sin cuerpo")?;
    let v: Value = serde_json::from_str(body).map_err(|e| e.to_string())?;
    match v.get("error") {
        Some(Value::String(e)) => Err(e.clone()),
        _ => Ok(v.get("result").cloned().unwrap_or(Value::Null)),
    }
}

fn call(addr: SocketAddr, action: &str, params: Value, read_timeout: Duration) -> Result<Value, String> {
    let mut s = TcpStream::connect_timeout(&addr, CONNECT_TIMEOUT).map_err(|e| e.to_string())?;
    s.set_read_timeout(Some(read_timeout)).map_err(|e| e.to_string())?;
    s.write_all(&request_bytes(action, &params)).map_err(|e| e.to_string())?;
    let mut raw = Vec::new();
    s.read_to_end(&mut raw).map_err(|e| e.to_string())?;
    parse_response(&raw)
}

/// Abre Anki (o trae su ventana al frente: una segunda instancia solo despierta a la primera)
/// y, si AnkiConnect responde, muestra el mazo. No bloquea la ventana: el mazo se abre en un hilo.
#[tauri::command]
pub fn open_anki(deck: Option<String>) -> Result<(), String> {
    let mut child = Command::new("anki").spawn().map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound { "anki-no-instalado".to_string() } else { e.to_string() }
    })?;
    std::thread::spawn(move || {
        if let Some(deck) = deck {
            let start = Instant::now();
            while start.elapsed() < STARTUP_WAIT {
                if call(addr(), "version", json!({}), READ_TIMEOUT).is_ok() {
                    let _ = call(addr(), "guiDeckOverview", json!({ "name": deck }), READ_TIMEOUT);
                    break;
                }
                std::thread::sleep(Duration::from_millis(500));
            }
        }
        let _ = child.wait(); // evita dejar un proceso zombi
    });
    Ok(())
}

fn deck_names() -> Vec<String> {
    call(addr(), "deckNames", json!({}), READ_TIMEOUT)
        .ok()
        .and_then(|v| serde_json::from_value(v).ok())
        .unwrap_or_default()
}

/// Nombres de los mazos, o vacío si Anki está cerrado o no tiene AnkiConnect.
/// Asíncrono para no frenar la ventana mientras se espera a Anki.
#[tauri::command]
pub async fn anki_decks() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(deck_names).await.unwrap_or_default()
}

/// El tipo de nota básico (anverso y reverso) según el idioma de Anki.
fn pick_basic(models: &[String]) -> Option<String> {
    ["Basic", "Básico", "Basique", "Einfach"]
        .iter()
        .find_map(|n| models.iter().find(|m| m == n))
        .or_else(|| models.iter().find(|m| m.starts_with("Basic") || m.starts_with("Básico")))
        .cloned()
}

fn add_note(deck: &str, front: &str, back: &str) -> Result<i64, String> {
    let closed = |_| "anki-cerrado".to_string();
    let models: Vec<String> = serde_json::from_value(call(addr(), "modelNames", json!({}), READ_TIMEOUT).map_err(closed)?).unwrap_or_default();
    let model = pick_basic(&models).ok_or("sin-tipo-basico")?;
    let fields: Vec<String> = serde_json::from_value(call(addr(), "modelFieldNames", json!({ "modelName": model }), READ_TIMEOUT)?).unwrap_or_default();
    let [f, b, ..] = fields.as_slice() else { return Err("sin-tipo-basico".into()) };
    let note = json!({
        "deckName": deck, "modelName": model, "fields": { f: front, b: back },
        "options": { "allowDuplicate": false }, "tags": ["inglesguide"],
    });
    match call(addr(), "addNote", json!({ "note": note }), READ_TIMEOUT) {
        Ok(id) => id.as_i64().ok_or_else(|| "Anki no creó la tarjeta".to_string()),
        Err(e) if e.contains("duplicate") => Err("duplicada".into()),
        Err(e) => Err(e),
    }
}

/// Crea una tarjeta básica en `deck`. Errores: `anki-cerrado`, `duplicada`, `sin-tipo-basico` u otro texto.
#[tauri::command]
pub async fn anki_add_note(deck: String, front: String, back: String) -> Result<i64, String> {
    tauri::async_runtime::spawn_blocking(move || add_note(&deck, &front, &back)).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    #[test]
    fn elige_el_tipo_basico_segun_idioma() {
        let m = |xs: &[&str]| xs.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert_eq!(pick_basic(&m(&["Cloze", "Basic", "Basic (and reversed card)"])).as_deref(), Some("Basic"));
        assert_eq!(pick_basic(&m(&["Básico (y tarjeta invertida)", "Básico"])).as_deref(), Some("Básico"));
        assert_eq!(pick_basic(&m(&["Basic-abc12"])).as_deref(), Some("Basic-abc12"));
        assert_eq!(pick_basic(&m(&["Cloze"])), None);
    }

    use super::*;
    use serde_json::json;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    #[test]
    fn arma_un_post_json() {
        let req = String::from_utf8(request_bytes("deckNames", &json!({}))).unwrap();
        assert!(req.starts_with("POST / HTTP/1.1\r\n"));
        let body = r#"{"action":"deckNames","params":{},"version":6}"#;
        assert!(req.contains(&format!("Content-Length: {}\r\n", body.len())));
        assert!(req.ends_with(&format!("\r\n\r\n{body}")));
    }

    #[test]
    fn lee_result_y_error() {
        let ok = b"HTTP/1.0 200 OK\r\nContent-Type: application/json\r\n\r\n{\"result\": [\"A\", \"B::C\"], \"error\": null}";
        assert_eq!(parse_response(ok).unwrap(), json!(["A", "B::C"]));
        let err = b"HTTP/1.0 200 OK\r\n\r\n{\"result\": null, \"error\": \"deck not found\"}";
        assert_eq!(parse_response(err).unwrap_err(), "deck not found");
        assert!(parse_response(b"basura").is_err());
    }

    #[test]
    fn llama_a_un_servidor_real() {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = server.local_addr().unwrap();
        std::thread::spawn(move || {
            let (mut s, _) = server.accept().unwrap();
            let mut buf = [0u8; 1024];
            let n = s.read(&mut buf).unwrap();
            assert!(String::from_utf8_lossy(&buf[..n]).contains("\"action\":\"version\""));
            s.write_all(b"HTTP/1.0 200 OK\r\n\r\n{\"result\": 6, \"error\": null}").unwrap();
        });
        assert_eq!(call(addr, "version", json!({}), Duration::from_secs(2)).unwrap(), json!(6));
    }

    #[test]
    fn sin_servidor_falla_rapido() {
        let addr = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap(); // se cierra al soltarlo
        let t = Instant::now();
        assert!(call(addr, "version", json!({}), Duration::from_secs(2)).is_err());
        assert!(t.elapsed() < Duration::from_secs(2));
    }

    /// Contra el Anki real del equipo (solo lectura). `cargo test -- --ignored con_anki_real`
    #[test]
    #[ignore]
    fn con_anki_real() {
        let decks = deck_names();
        println!("{decks:?}");
        assert!(!decks.is_empty());
    }
}
