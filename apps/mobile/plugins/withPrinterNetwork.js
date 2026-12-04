/**
 * Expo config plugin for the Printer Console (plan 09.3 / v3 09.5):
 *  - Android: http to private IPs only (the app enforces it — see below), and <queries> so the app can
 *    see and open ANSER NexLink (com.anser.nexlink_v2 and the old com.anser.nexlink) on Android 11+.
 *  - NEARBY_WIFI_DEVICES flagged neverForLocation.
 * Android's network security config can't express IP ranges (CIDR), and printers on site Wi-Fi or Ethernet can
 * have any private address. So cleartext is permitted at the platform level and the APP enforces the rule:
 * src/lib/printerNet.ts and the Web Console screen only ever load http:// URLs whose host is a private IPv4
 * address (10/8, 172.16/12, 192.168/16, 169.254/16) — every other navigation is blocked. Our API is HTTPS only.
 */
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const NEXLINK_PACKAGES = ["com.anser.nexlink_v2", "com.anser.nexlink"];

const NETWORK_SECURITY_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- Printer Web Consoles are plain http on private IPs. The app blocks any http:// URL that isn't a private IPv4. -->
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;

function withQueriesAndPermissions(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.queries = manifest.queries ?? [];
    const pkgs = NEXLINK_PACKAGES.map((name) => ({ $: { "android:name": name } }));
    manifest.queries.push({ package: pkgs, intent: [{ action: [{ $: { "android:name": "android.intent.action.VIEW" } }], data: [{ $: { "android:scheme": "https" } }] }] });

    const perms = manifest["uses-permission"] ?? [];
    const nearby = perms.find((p) => p.$["android:name"] === "android.permission.NEARBY_WIFI_DEVICES");
    if (nearby) nearby.$["android:usesPermissionFlags"] = "neverForLocation";
    const fine = perms.find((p) => p.$["android:name"] === "android.permission.ACCESS_FINE_LOCATION");
    if (fine) fine.$["android:maxSdkVersion"] = "32";

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$["android:networkSecurityConfig"] = "@xml/network_security_config";
    return cfg;
  });
}

function withNetworkSecurityFile(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/res/xml");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "network_security_config.xml"), NETWORK_SECURITY_XML);
      return cfg;
    },
  ]);
}

module.exports = function withPrinterNetwork(config) {
  return withNetworkSecurityFile(withQueriesAndPermissions(config));
};
