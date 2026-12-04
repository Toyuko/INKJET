//! PC checks for Xonnect (read automatically — no questionnaire on the desktop) and Xonnect / Net Commander detection.

use serde::Serialize;
use std::path::Path;
use sysinfo::{Disks, System};

use crate::util::run;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SysInfo {
    os: String,
    os_version: String,
    long_os_version: String,
    is64_bit: bool,
    cpu_name: String,
    logical_cpus: usize,
    ram_gb: f64,
    free_disk_gb: f64,
    host_name: String,
    arch: String,
}

#[tauri::command]
pub fn system_info() -> SysInfo {
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_cpu_all();
    let disks = Disks::new_with_refreshed_list();
    // Xonnect installs to C:\ by default, so use the system drive's free space on Windows.
    let free = disks
        .list()
        .iter()
        .find(|d| d.mount_point() == Path::new("C:\\") || d.mount_point() == Path::new("/"))
        .map(|d| d.available_space())
        .or_else(|| disks.list().iter().map(|d| d.available_space()).max())
        .unwrap_or(0);
    let os = if cfg!(windows) {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    };
    let build = System::kernel_version().unwrap_or_default();
    SysInfo {
        os: os.into(),
        // "10.0.<build>" on Windows so the shared check can tell Windows 10/11 apart from older versions.
        os_version: if cfg!(windows) {
            format!("10.0.{}", build)
        } else {
            System::os_version().unwrap_or_default()
        },
        long_os_version: System::long_os_version().unwrap_or_default(),
        is64_bit: cfg!(target_pointer_width = "64"),
        cpu_name: sys.cpus().first().map(|c| c.brand().trim().to_string()).unwrap_or_default(),
        logical_cpus: sys.cpus().len(),
        ram_gb: sys.total_memory() as f64 / 1024.0 / 1024.0 / 1024.0,
        free_disk_gb: free as f64 / 1024.0 / 1024.0 / 1024.0,
        host_name: System::host_name().unwrap_or_default(),
        arch: std::env::consts::ARCH.into(),
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XonnectStatus {
    installed: bool,
    running: bool,
    install_dir: String,
    url: String,
}

/// Xonnect installs to C:\Xonnect\ by default (Xonnect User Manual V1.5, 2.2) and serves its web page on TCP 25100.
#[tauri::command]
pub async fn xonnect_status() -> XonnectStatus {
    let dir = "C:\\Xonnect\\";
    let installed = cfg!(windows) && (Path::new(dir).join("uninst.exe").exists() || Path::new(dir).exists());
    let running = crate::net::port_open("127.0.0.1".into(), 25100, 600).await;
    XonnectStatus {
        installed,
        running,
        install_dir: dir.into(),
        url: "http://localhost:25100/".into(),
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    installed: bool,
    detail: Option<String>,
}

/// Net Commander (U2 series) — look for it in the Windows uninstall registry keys.
#[tauri::command]
pub fn net_commander_status() -> AppStatus {
    if !cfg!(windows) {
        return AppStatus {
            installed: false,
            detail: Some("Net Commander runs on Windows.".into()),
        };
    }
    for key in [
        "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
        "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
        "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
    ] {
        if let Ok(out) = run("reg", &["query", key, "/s", "/f", "Commander", "/d"]) {
            if out.to_lowercase().contains("commander") {
                return AppStatus {
                    installed: true,
                    detail: out.lines().find(|l| l.contains("DisplayName")).map(|l| l.trim().to_string()),
                };
            }
        }
    }
    AppStatus {
        installed: false,
        detail: None,
    }
}
