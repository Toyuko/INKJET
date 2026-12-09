//! Raw networking for the ANSER NexGen protocol (framing and parsing live in @ijp/protocol, TypeScript).
//! tcp_request returns ONE complete TCP ADU: the 6-byte header, then `Length` more bytes.

use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::Serialize;
use std::io::{ErrorKind, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpStream, UdpSocket};
use std::time::{Duration, Instant};

use crate::util::run;

#[derive(Serialize)]
pub struct UdpReply {
    host: String,
    data: String,
}

/// Upper bound for any network wait requested by the webview, so a bad value can't hang a worker thread.
const MAX_TIMEOUT_MS: u64 = 30_000;

/// Private IPv4 only (10/8, 172.16/12, 192.168/16, link-local, loopback). Printers are never reached on public addresses.
pub fn is_private_ipv4(host: &str) -> bool {
    match host.parse::<Ipv4Addr>() {
        Ok(ip) => ip.is_private() || ip.is_link_local() || ip.is_loopback(),
        Err(_) => false,
    }
}

#[tauri::command]
pub async fn udp_broadcast(payload_b64: String, port: u16, timeout_ms: u64, address: String) -> Result<Vec<UdpReply>, String> {
    // Discovery only ever targets the local network: limited broadcast or a private (sub)net address.
    let broadcast = address.parse::<Ipv4Addr>().map(|ip| ip.is_broadcast()).unwrap_or(false);
    if !(broadcast || is_private_ipv4(&address)) {
        return Err("Printer discovery only runs on your local network.".into());
    }
    let timeout_ms = timeout_ms.min(MAX_TIMEOUT_MS);
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<UdpReply>, String> {
        let payload = B64.decode(payload_b64).map_err(|e| e.to_string())?;
        let sock = UdpSocket::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
        sock.set_broadcast(true).map_err(|e| e.to_string())?;
        sock.set_read_timeout(Some(Duration::from_millis(250))).map_err(|e| e.to_string())?;
        let dest: SocketAddr = format!("{}:{}", address, port)
            .parse()
            .map_err(|e: std::net::AddrParseError| e.to_string())?;
        sock.send_to(&payload, dest).map_err(|e| e.to_string())?;
        let deadline = Instant::now() + Duration::from_millis(timeout_ms);
        let mut out = Vec::new();
        let mut buf = [0u8; 2048];
        while Instant::now() < deadline {
            match sock.recv_from(&mut buf) {
                Ok((n, from)) => out.push(UdpReply {
                    host: from.ip().to_string(),
                    data: B64.encode(&buf[..n]),
                }),
                Err(e) if e.kind() == ErrorKind::WouldBlock || e.kind() == ErrorKind::TimedOut => continue,
                Err(e) => return Err(e.to_string()),
            }
        }
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn tcp_request(host: String, port: u16, payload_b64: String, timeout_ms: u64) -> Result<String, String> {
    if !is_private_ipv4(&host) {
        return Err("Printers are only reached on a private network address.".into());
    }
    let timeout_ms = timeout_ms.clamp(1, MAX_TIMEOUT_MS);
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let payload = B64.decode(payload_b64).map_err(|e| e.to_string())?;
        let addr: SocketAddr = format!("{}:{}", host, port)
            .parse()
            .map_err(|e: std::net::AddrParseError| e.to_string())?;
        let timeout = Duration::from_millis(timeout_ms);
        let mut s = TcpStream::connect_timeout(&addr, timeout).map_err(|e| format!("Can't reach the printer at {}: {}", host, e))?;
        s.set_read_timeout(Some(timeout)).map_err(|e| e.to_string())?;
        s.set_write_timeout(Some(timeout)).map_err(|e| e.to_string())?;
        s.write_all(&payload).map_err(|e| e.to_string())?;
        let mut header = [0u8; 6];
        s.read_exact(&mut header).map_err(|e| e.to_string())?;
        let len = ((header[4] as usize) << 8) | header[5] as usize;
        let mut body = vec![0u8; len];
        s.read_exact(&mut body).map_err(|e| e.to_string())?;
        let mut all = header.to_vec();
        all.extend_from_slice(&body);
        Ok(B64.encode(all))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The OS ARP table as text (parsed by parseArpTable in @ijp/shared) — finds a printer's IP from its MAC.
#[tauri::command]
pub fn arp_table() -> Result<String, String> {
    if cfg!(windows) {
        run("arp", &["-a"])
    } else {
        run("arp", &["-an"])
    }
}

#[tauri::command]
pub async fn port_open(host: String, port: u16, timeout_ms: u64) -> bool {
    tauri::async_runtime::spawn_blocking(move || {
        format!("{}:{}", host, port)
            .parse::<SocketAddr>()
            .map(|a| TcpStream::connect_timeout(&a, Duration::from_millis(timeout_ms)).is_ok())
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

/// This PC's main IPv4 address (no packets are sent — connect() on UDP just picks a route).
#[tauri::command]
pub fn local_ipv4() -> Option<String> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("8.8.8.8:80").ok()?;
    match s.local_addr().ok()? {
        SocketAddr::V4(a) => Some(a.ip().to_string()),
        _ => None,
    }
}
