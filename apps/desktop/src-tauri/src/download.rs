//! Resumable downloads (the Xonnect installer is 767 MB) into the user's Downloads folder, with progress events.
//! URLs must be HTTPS (or localhost HTTP for local API development). File hashes are limited to the Downloads folder.

use futures_util::StreamExt;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::AsyncWriteExt;

fn assert_allowed_download_url(url: &str) -> Result<(), String> {
    let lower = url.trim().to_ascii_lowercase();
    if lower.starts_with("https://") {
        return Ok(());
    }
    if lower.starts_with("http://localhost:") || lower.starts_with("http://127.0.0.1:") {
        return Ok(());
    }
    Err("Downloads must use a secure HTTPS link from INKJETPRINT.".into())
}

fn assert_under_dir(path: &Path, root: &Path) -> Result<PathBuf, String> {
    let canon = path.canonicalize().map_err(|e| e.to_string())?;
    let root = root.canonicalize().map_err(|e| e.to_string())?;
    if !canon.starts_with(&root) {
        return Err("That file is outside the Downloads folder.".into());
    }
    Ok(canon)
}

#[tauri::command]
pub async fn download_file(app: AppHandle, url: String, file_name: String) -> Result<String, String> {
    assert_allowed_download_url(&url)?;
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let safe: String = file_name
        .chars()
        .map(|c| if c.is_alphanumeric() || ".-_ #()".contains(c) { c } else { '_' })
        .collect();
    if safe.is_empty() || safe == "." || safe == ".." || safe.contains("..") {
        return Err("Invalid download file name.".into());
    }
    let final_path = dir.join(&safe);
    let part = dir.join(format!("{}.part", safe));
    let mut have = tokio::fs::metadata(&part).await.map(|m| m.len()).unwrap_or(0);

    let client = reqwest::Client::new();
    let mut req = client.get(&url);
    if have > 0 {
        req = req.header(reqwest::header::RANGE, format!("bytes={}-", have));
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    let status = res.status();
    if !status.is_success() {
        return Err(format!("Download failed ({}). The link may have expired — try again.", status));
    }
    if have > 0 && status != reqwest::StatusCode::PARTIAL_CONTENT {
        have = 0; // server ignored the range — start again
    }
    let total = res.content_length().map(|l| l + have);
    let mut file = if have > 0 {
        tokio::fs::OpenOptions::new().append(true).open(&part).await
    } else {
        tokio::fs::File::create(&part).await
    }
    .map_err(|e| e.to_string())?;

    let mut received = have;
    let mut last = std::time::Instant::now();
    let mut stream = res.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| {
            format!(
                "Connection dropped at {} MB — tap Download again to resume. ({})",
                received / 1_048_576,
                e
            )
        })?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
        received += chunk.len() as u64;
        if last.elapsed().as_millis() > 300 {
            let _ = app.emit("download-progress", json!({ "name": safe, "received": received, "total": total }));
            last = std::time::Instant::now();
        }
    }
    file.flush().await.map_err(|e| e.to_string())?;
    drop(file);
    tokio::fs::rename(&part, &final_path).await.map_err(|e| e.to_string())?;
    let _ = app.emit(
        "download-progress",
        json!({ "name": safe, "received": received, "total": total, "done": true }),
    );
    Ok(final_path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn sha256_file(app: AppHandle, path: String) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let checked = assert_under_dir(Path::new(&path), &dir)?;
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        use std::io::Read;
        let mut f = std::fs::File::open(&checked).map_err(|e| e.to_string())?;
        let mut h = Sha256::new();
        let mut buf = vec![0u8; 1 << 20];
        loop {
            let n = f.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            h.update(&buf[..n]);
        }
        Ok(hex::encode(h.finalize()))
    })
    .await
    .map_err(|e| e.to_string())?
}
