/** Typed wrappers for the Rust commands in src-tauri/src. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface SysInfo {
  os: "windows" | "macos" | "linux";
  osVersion: string;
  longOsVersion: string;
  is64Bit: boolean;
  cpuName: string;
  logicalCpus: number;
  ramGb: number;
  freeDiskGb: number;
  hostName: string;
  arch: string;
}

export const native = {
  udpBroadcast: (payloadB64: string, port: number, timeoutMs: number, address: string) =>
    invoke<{ host: string; data: string }[]>("udp_broadcast", { payloadB64, port, timeoutMs, address }),
  tcpRequest: (host: string, port: number, payloadB64: string, timeoutMs: number) => invoke<string>("tcp_request", { host, port, payloadB64, timeoutMs }),
  arpTable: () => invoke<string>("arp_table"),
  portOpen: (host: string, port: number, timeoutMs = 800) => invoke<boolean>("port_open", { host, port, timeoutMs }),
  localIpv4: () => invoke<string | null>("local_ipv4"),
  systemInfo: () => invoke<SysInfo>("system_info"),
  xonnectStatus: () => invoke<{ installed: boolean; running: boolean; installDir: string; url: string }>("xonnect_status"),
  netCommanderStatus: () => invoke<{ installed: boolean; detail: string | null }>("net_commander_status"),
  wifiCurrent: () => invoke<string | null>("wifi_current"),
  wifiJoin: (ssid: string, password?: string | null) => invoke<boolean>("wifi_join", { ssid, password: password ?? null }),
  wifiRestore: (ssid: string) => invoke<boolean>("wifi_restore", { ssid }),
  downloadFile: (url: string, fileName: string) => invoke<string>("download_file", { url, fileName }),
  sha256File: (path: string) => invoke<string>("sha256_file", { path }), // Rust restricts path to Downloads folder
  secretSet: (key: string, value: string) => invoke<void>("secret_set", { key, value }),
  secretGet: (key: string) => invoke<string | null>("secret_get", { key }),
  secretDelete: (key: string) => invoke<void>("secret_delete", { key }),
  gatewayStart: (intervalSeconds: number) => invoke<void>("gateway_start", { intervalSeconds }),
  gatewayStop: () => invoke<void>("gateway_stop"),
  openWebConsole: (url: string, title: string) => invoke<void>("open_web_console", { url, title }),
};

export interface DownloadProgress {
  name: string;
  received: number;
  total: number | null;
  done?: boolean;
}

export const onDownloadProgress = (cb: (p: DownloadProgress) => void): Promise<UnlistenFn> => listen<DownloadProgress>("download-progress", (e) => cb(e.payload));
export const onGatewayTick = (cb: () => void): Promise<UnlistenFn> => listen<number>("gateway-tick", () => cb());

/** True when running inside the Tauri shell (false in a plain browser during UI work). */
export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
