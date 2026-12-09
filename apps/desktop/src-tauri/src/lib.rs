//! INKJETPRINT desktop app (Tauri 2.12) — Windows and macOS.
//!  - Printer Console on the PC: find printers by MAC (UDP scan / ARP), status over TCP 25001, Web Console windows.
//!  - Site Gateway: a timer emits `gateway-tick`; the TypeScript side checks printers and reports to the API.
//!  - Xonnect and Net Commander: automatic PC check, resumable download, install, open.
//!  - Secrets (session token, gateway token) in the OS keychain (Windows Credential Manager / macOS Keychain).

mod download;
mod net;
mod sys;
mod util;
mod wifi;

use std::sync::Mutex;
use tauri::{Emitter, Manager};

const KEYCHAIN_SERVICE: &str = "au.com.inkjetprint.desktop";

struct Gateway(Mutex<Option<tauri::async_runtime::JoinHandle<()>>>);

#[tauri::command]
fn secret_set(key: String, value: String) -> Result<(), String> {
    keyring::Entry::new(KEYCHAIN_SERVICE, &key)
        .and_then(|e| e.set_password(&value))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn secret_get(key: String) -> Option<String> {
    keyring::Entry::new(KEYCHAIN_SERVICE, &key).ok()?.get_password().ok()
}

#[tauri::command]
fn secret_delete(key: String) -> Result<(), String> {
    match keyring::Entry::new(KEYCHAIN_SERVICE, &key).and_then(|e| e.delete_credential()) {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// Start (or restart) the Site Gateway timer. The webview handles each tick even when the window is hidden in the tray.
#[tauri::command]
fn gateway_start(app: tauri::AppHandle, state: tauri::State<'_, Gateway>, interval_seconds: u64) -> Result<(), String> {
    let mut slot = state.0.lock().map_err(|e| e.to_string())?;
    if let Some(h) = slot.take() {
        h.abort();
    }
    // Product window: 30 seconds – 15 minutes (default 60).
    let secs = interval_seconds.clamp(30, 900);
    let handle = app.clone();
    *slot = Some(tauri::async_runtime::spawn(async move {
        loop {
            let _ = handle.emit("gateway-tick", secs);
            tokio::time::sleep(std::time::Duration::from_secs(secs)).await;
        }
    }));
    Ok(())
}

#[tauri::command]
fn gateway_stop(state: tauri::State<'_, Gateway>) -> Result<(), String> {
    if let Some(h) = state.0.lock().map_err(|e| e.to_string())?.take() {
        h.abort();
    }
    Ok(())
}

/// Open a printer's Web Console (or Xonnect on this PC) in its own window. Local network addresses only;
/// these windows load remote pages and have no access to the app's commands.
#[tauri::command]
async fn open_web_console(app: tauri::AppHandle, url: String, title: String) -> Result<(), String> {
    // Decide on the host the URL parser sees (not string trimming), so tricks like
    // "http://10.0.0.5@example.com/" or backslashes can't open a public site in an app window.
    let parsed = url.parse::<tauri::Url>().map_err(|e| e.to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("Only printers and PCs on your local network can be opened here.".into());
    }
    let host = parsed.host_str().unwrap_or("").to_string();
    if !(net::is_private_ipv4(&host) || host == "localhost") {
        return Err("Only printers and PCs on your local network can be opened here.".into());
    }
    let label = format!("console-{}", host.replace('.', "-"));
    if let Some(w) = app.get_webview_window(&label) {
        w.navigate(parsed).map_err(|e| e.to_string())?;
        let _ = w.set_focus();
        return Ok(());
    }
    tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::External(parsed))
        .title(title)
        .inner_size(1100.0, 800.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--gateway"]),
        ))
        .manage(Gateway(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            net::udp_broadcast,
            net::tcp_request,
            net::arp_table,
            net::port_open,
            net::local_ipv4,
            sys::system_info,
            sys::xonnect_status,
            sys::net_commander_status,
            wifi::wifi_current,
            wifi::wifi_join,
            wifi::wifi_restore,
            download::download_file,
            download::sha256_file,
            secret_set,
            secret_get,
            secret_delete,
            gateway_start,
            gateway_stop,
            open_web_console
        ])
        .run(tauri::generate_context!())
        .expect("error while running the INKJETPRINT desktop app");
}
