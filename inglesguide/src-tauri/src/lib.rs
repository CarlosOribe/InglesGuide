mod anki;
mod covers;
mod media;
mod scan;
mod subs;
mod whisper;
mod youtube;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            scan::scan_folder,
            scan::paths_exist,
            scan::allow_asset_path,
            anki::open_anki,
            media::media_server,
            anki::anki_decks,
            anki::anki_add_note,
            subs::find_subtitles,
            subs::has_subtitles,
            covers::cover_art,
            covers::media_extent,
            whisper::subs_model_ready,
            whisper::subs_generate,
            whisper::subs_cancel,
            youtube::yt_probe,
            youtube::yt_download,
            youtube::yt_cancel,
            youtube::yt_fetch_subs,
            youtube::yt_download_root
        ])
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|_, event| {
            if let tauri::RunEvent::Exit = event {
                youtube::kill_running();
                whisper::kill_running();
            }
        });
}
