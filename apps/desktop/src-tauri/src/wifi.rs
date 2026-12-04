//! Join a printer's own Wi-Fi (NEX-<MAC>) and go back to the site network.
//! Best Site Gateway set-up: the PC is wired to the site network by Ethernet (internet stays up) and its
//! Wi-Fi adapter visits each printer in turn.

use std::time::{Duration, Instant};

use crate::util::run;

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

#[tauri::command]
pub fn wifi_current() -> Option<String> {
    if cfg!(windows) {
        let out = run("netsh", &["wlan", "show", "interfaces"]).ok()?;
        out.lines()
            .map(|l| l.trim())
            .find(|l| l.starts_with("SSID") && !l.starts_with("SSID name") && l.contains(':'))
            .and_then(|l| l.splitn(2, ':').nth(1))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    } else if cfg!(target_os = "macos") {
        let out = run("networksetup", &["-getairportnetwork", "en0"]).ok()?;
        out.split(": ").nth(1).map(|s| s.trim().to_string())
    } else {
        None
    }
}

#[tauri::command]
pub async fn wifi_join(ssid: String, password: Option<String>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<bool, String> {
        if cfg!(windows) {
            let security = match password.as_deref().filter(|p| !p.is_empty()) {
                Some(pw) => format!(
                    "<authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption><sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>{}</keyMaterial></sharedKey>",
                    xml_escape(pw)
                ),
                None => "<authEncryption><authentication>open</authentication><encryption>none</encryption><useOneX>false</useOneX></authEncryption>".into(),
            };
            let name = xml_escape(&ssid);
            let profile = format!(
                r#"<?xml version="1.0"?><WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1"><name>{n}</name><SSIDConfig><SSID><name>{n}</name></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>manual</connectionMode><MSM><security>{s}</security></MSM></WLANProfile>"#,
                n = name,
                s = security
            );
            let path = std::env::temp_dir().join("ijp-printer-wifi.xml");
            std::fs::write(&path, profile).map_err(|e| e.to_string())?;
            let file_arg = format!("filename={}", path.display());
            run("netsh", &["wlan", "add", "profile", &file_arg, "user=current"])?;
            let _ = std::fs::remove_file(&path);
            let name_arg = format!("name={}", ssid);
            let ssid_arg = format!("ssid={}", ssid);
            run("netsh", &["wlan", "connect", &name_arg, &ssid_arg])?;
        } else if cfg!(target_os = "macos") {
            let mut args = vec!["-setairportnetwork", "en0", ssid.as_str()];
            if let Some(pw) = password.as_deref().filter(|p| !p.is_empty()) {
                args.push(pw);
            }
            run("networksetup", &args)?;
        } else {
            return Err("Joining printer Wi-Fi is supported on Windows and macOS.".into());
        }
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(20) {
            if wifi_current().as_deref() == Some(ssid.as_str()) {
                std::thread::sleep(Duration::from_millis(1500)); // let DHCP give us 192.168.83.x
                return Ok(true);
            }
            std::thread::sleep(Duration::from_millis(500));
        }
        Err(format!("Couldn't join {}. Check the printer is on and the Wi-Fi dongle is fully inserted.", ssid))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Rejoin the network the PC was on before (Windows remembers its profile).
#[tauri::command]
pub async fn wifi_restore(ssid: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<bool, String> {
        if cfg!(windows) {
            let name_arg = format!("name={}", ssid);
            run("netsh", &["wlan", "connect", &name_arg])?;
        } else if cfg!(target_os = "macos") {
            run("networksetup", &["-setairportnetwork", "en0", ssid.as_str()])?;
        }
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}
