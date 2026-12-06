/**
 * INKJETPRINT mobile app — Expo SDK 58 (React Native 0.88), iOS and Android from one codebase (EAS Build).
 * After install run `npx expo install --fix` so every Expo package matches SDK 58 exactly.
 */
import type { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "INKJETPRINT",
  slug: "inkjetprint",
  scheme: "inkjetprint",
  owner: "inkjetprint", // Expo account registered to INKJETPRINT Pty Ltd (plan 17.2)
  version: "3.0.0",
  orientation: "default", // tablets on the line run landscape
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#FFFFFF",
  ios: {
    bundleIdentifier: "au.com.inkjetprint.app",
    supportsTablet: true,
    associatedDomains: ["applinks:app.inkjetprint.com.au"],
    infoPlist: {
      NSCameraUsageDescription: "Scan printer QR tags and Wi-Fi dongle labels, and take photos of test prints and serial labels for support.",
      NSPhotoLibraryUsageDescription: "Attach photos and videos of your printer, test prints and packaging.",
      NSMicrophoneUsageDescription: "Record a video of your printer running for a reward.",
      NSLocalNetworkUsageDescription: "Find your ANSER printers on this network, show their status and open their Web Console.",
      NSLocationWhenInUseUsageDescription: "iOS needs this to read the name of the Wi-Fi network, so we can tell whether you're connected to a printer.",
      // Local http only (printer Web Console at 192.168.83.1 and site IPs). Everything else stays HTTPS.
      NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
      ITSAppUsesNonExemptEncryption: false,
    },
    entitlements: {
      "com.apple.developer.networking.HotspotConfiguration": true, // join NEX-<MAC> printer Wi-Fi
      "com.apple.developer.networking.wifi-info": true, // read the current SSID
      // Apple must approve this one — apply on day 1 (plan 09.3). Needed for the UDP broadcast scan.
      "com.apple.developer.networking.multicast": true,
    },
  },
  android: {
    package: "au.com.inkjetprint.app",
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#141414" },
    permissions: [
      "CAMERA",
      "RECORD_AUDIO",
      "ACCESS_NETWORK_STATE",
      "ACCESS_WIFI_STATE",
      "CHANGE_WIFI_STATE",
      "CHANGE_NETWORK_STATE",
      "CHANGE_WIFI_MULTICAST_STATE",
      "NEARBY_WIFI_DEVICES",
      "ACCESS_FINE_LOCATION", // Android 12 and earlier need it to scan Wi-Fi networks
      "POST_NOTIFICATIONS",
    ],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: "app.inkjetprint.com.au", pathPrefix: "/q/" },
          { scheme: "https", host: "app.inkjetprint.com.au", pathPrefix: "/join/" },
          { scheme: "https", host: "app.inkjetprint.com.au", pathPrefix: "/r/" },
          { scheme: "https", host: "app.inkjetprint.com.au", pathPrefix: "/s/" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: { bundler: "metro", output: "static", favicon: "./assets/icon.png" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    ["expo-splash-screen", { image: "./assets/splash.png", resizeMode: "contain", backgroundColor: "#141414" }],
    ["expo-camera", { cameraPermission: "Scan printer QR tags and Wi-Fi dongle labels." }],
    ["expo-image-picker", { photosPermission: "Attach photos and videos of your printer and test prints." }],
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: "#78BE20" }],
    // Printer Web Console is plain http on the local network (Android allows it for private IPs only — see the plugin).
    ["expo-build-properties", { android: { minSdkVersion: 26, targetSdkVersion: 36 }, ios: { deploymentTarget: "16.4" } }],
    ["@stripe/stripe-react-native", { merchantIdentifier: "merchant.au.com.inkjetprint", enableGooglePay: false }],
    "./plugins/withPrinterNetwork",
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787",
    webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? "https://inkjetprint.vercel.app",
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    eas: { projectId: process.env.EAS_PROJECT_ID ?? "SET_AFTER_eas_init" },
  },
});
