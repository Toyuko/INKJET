//! Resumable downloads (the Xonnect installer is 767 MB) into the user's Downloads folder, with progress events.

use futures_util::StreamExt;
use serde_json::json;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::AsyncWriteExt;

#[tauri::command]
pub async fn download_file(app: AppHandle, url: String, file_name: String) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let safe: String = file_name
        .chars()
        .map(|c| if c.is_alphanumeric() || ".-_ #()".contains(c) { c } else { '_' })
        .collect();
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
pub async fn sha256_file(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        use std::io::Read;
        let mut f = std::fs::File::open(&path).map_err(|e| e.to_string())?;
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
