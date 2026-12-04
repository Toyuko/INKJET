/**
 * JS side of the local `printer-net` Expo module (Kotlin + Swift). On web or Expo Go the module is
 * missing, so every call falls back to a clear "needs the INKJETPRINT app" error.
 */
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";

export interface DeviceInfo {
  platform: "android" | "ios";
  sdkInt: number;
  abis: string[];
  abis64: string[];
  manufacturer: string;
  model: string;
}

interface PrinterNetNative {
  deviceInfo(): Promise<DeviceInfo>;
  joinWifi(ssid: string, passphrase: string | null, timeoutMs: number): Promise<boolean>;
  leaveWifi(ssid?: string | null): Promise<boolean>;
  currentSsid(): Promise<string | null>;
  scanNexNetworks(): Promise<{ ssid: string; level?: string }[]>;
  udpBroadcast(payloadB64: string, port: number, timeoutMs: number, address: string): Promise<{ host: string; data: string }[]>;
  tcpRequest(host: string, port: number, payloadB64: string, timeoutMs: number): Promise<string>;
  isPackageInstalled(pkg: string): boolean;
  launchPackage(pkg: string): Promise<boolean>;
}

const native = requireOptionalNativeModule<PrinterNetNative>("PrinterNet");

function need(): PrinterNetNative {
  if (!native) throw new Error(Platform.OS === "web" ? "Printer connections need the INKJETPRINT app on a phone, tablet or PC." : "This build doesn't include printer networking. Use a development or store build (not Expo Go).");
  return native;
}

export const PrinterNet = {
  available: Boolean(native),
  deviceInfo: () => need().deviceInfo(),
  joinWifi: (ssid: string, passphrase?: string | null, timeoutMs = 20000) => need().joinWifi(ssid, passphrase ?? null, timeoutMs),
  leaveWifi: (ssid?: string | null) => (native ? native.leaveWifi(ssid ?? null) : Promise.resolve(true)),
  currentSsid: () => (native ? native.currentSsid() : Promise.resolve(null)),
  scanNexNetworks: () => (native && Platform.OS === "android" ? native.scanNexNetworks() : Promise.resolve([])),
  udpBroadcast: (payloadB64: string, port: number, timeoutMs: number, address: string) => need().udpBroadcast(payloadB64, port, timeoutMs, address),
  tcpRequest: (host: string, port: number, payloadB64: string, timeoutMs: number) => need().tcpRequest(host, port, payloadB64, timeoutMs),
  isPackageInstalled: (pkg: string) => (native ? native.isPackageInstalled(pkg) : false),
  launchPackage: (pkg: string) => (native ? native.launchPackage(pkg) : Promise.resolve(false)),
};
