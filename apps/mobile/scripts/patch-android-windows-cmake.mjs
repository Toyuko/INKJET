/**
 * After `expo prebuild`, patch the generated Android project for Windows builds:
 * - CMAKE_OBJECT_PATH_MAX (MAX_PATH / ninja)
 * - dual ABI + tooling.parallel=false
 * - release signing from apps/mobile/credentials (if present)
 *
 * Usage (from apps/mobile):
 *   node ./scripts/patch-android-windows-cmake.mjs
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const gradle = join(root, "android", "app", "build.gradle");
const props = join(root, "android", "gradle.properties");
const credProps = join(root, "credentials", "keystore.properties");
const androidKeyProps = join(root, "android", "keystore.properties");

if (!existsSync(gradle)) {
  console.error(`Missing ${gradle}. Run expo prebuild first.`);
  process.exit(1);
}

let g = readFileSync(gradle, "utf8");
if (g.includes("CMAKE_OBJECT_PATH_MAX")) {
  console.log("build.gradle already has CMAKE_OBJECT_PATH_MAX");
} else {
  const needle = 'buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL"';
  const idx = g.indexOf(needle);
  if (idx < 0) {
    console.error("Could not find defaultConfig insertion point in build.gradle");
    process.exit(1);
  }
  const lineEnd = g.indexOf("\n", idx);
  const insert = `
        // Windows ninja mirrors absolute source paths into .cxx object dirs and hits MAX_PATH.
        // Force CMake to hash long object paths so :app:buildCMakeDebug can succeed.
        externalNativeBuild {
            cmake {
                // Keep under Windows MAX_PATH (260) so CMake hashes long mirrored source paths.
                arguments "-DCMAKE_OBJECT_PATH_MAX=250"
            }
        }
`;
  g = g.slice(0, lineEnd + 1) + insert + g.slice(lineEnd + 1);
  writeFileSync(gradle, g);
  console.log("Patched android/app/build.gradle with CMAKE_OBJECT_PATH_MAX=250");
}

// Re-read after possible CMAKE patch
g = readFileSync(gradle, "utf8");
if (g.includes("signingConfigs.release") || g.includes("signingConfigs {\n        release")) {
  console.log("build.gradle already has release signingConfig");
} else if (g.includes("signingConfig signingConfigs.debug") && g.includes("buildTypes")) {
  const oldBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`;
  const newBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            def keystorePropertiesFile = rootProject.file("keystore.properties")
            def keystoreProperties = new Properties()
            if (keystorePropertiesFile.exists()) {
                keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
                storeFile rootProject.file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
            }
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            def releaseProps = rootProject.file("keystore.properties")
            if (releaseProps.exists()) {
                signingConfig signingConfigs.release
            } else {
                signingConfig signingConfigs.debug
            }`;
  if (g.includes(oldBlock)) {
    g = g.replace(oldBlock, newBlock);
    writeFileSync(gradle, g);
    console.log("Patched android/app/build.gradle with release signingConfig");
  } else {
    console.warn("Could not patch release signing — apply manually if needed");
  }
}

if (existsSync(credProps)) {
  copyFileSync(credProps, androidKeyProps);
  console.log("Copied credentials/keystore.properties → android/keystore.properties");
}

// Stripe tapandpay exclude (needed for assembleRelease on AGP 9 / Stripe ≤0.81)
const rootGradle = join(root, "android", "build.gradle");
if (existsSync(rootGradle)) {
  let rg = readFileSync(rootGradle, "utf8");
  if (rg.includes("play-services-tapandpay")) {
    console.log("android/build.gradle already excludes play-services-tapandpay");
  } else {
    const repoBlockEnd = `    maven { url 'https://www.jitpack.io' }
  }
}`;
    const withExclude = `    maven { url 'https://www.jitpack.io' }
  }

  // Stripe issuing compileOnly → private TapAndPay SDK breaks release lint on AGP 9.
  configurations.configureEach { configuration ->
    configuration.exclude group: "com.google.android.gms", module: "play-services-tapandpay"
  }
}`;
    if (rg.includes(repoBlockEnd)) {
      rg = rg.replace(repoBlockEnd, withExclude);
      writeFileSync(rootGradle, rg);
      console.log("Patched android/build.gradle to exclude play-services-tapandpay");
    } else {
      console.warn("Could not patch tapandpay exclude into android/build.gradle");
    }
  }
}

if (existsSync(props)) {
  let p = readFileSync(props, "utf8");
  let changed = false;
  if (/reactNativeArchitectures=.*/.test(p)) {
    const next = p.replace(/reactNativeArchitectures=.*/g, "reactNativeArchitectures=arm64-v8a,x86_64");
    if (next !== p) {
      p = next;
      changed = true;
    }
  }
  if (/org\.gradle\.tooling\.parallel\s*=\s*true/.test(p)) {
    p = p.replace(/org\.gradle\.tooling\.parallel\s*=\s*true/, "org.gradle.tooling.parallel=false");
    changed = true;
  } else if (!/org\.gradle\.tooling\.parallel\s*=/.test(p)) {
    p = p.trimEnd() + "\norg.gradle.tooling.parallel=false\n";
    changed = true;
  }
  if (changed) {
    writeFileSync(props, p);
    console.log("Patched android/gradle.properties (ABI + tooling.parallel)");
  } else {
    console.log("gradle.properties already patched");
  }
}

console.log("Tip: on Windows, build from a short path without spaces (e.g. C:\\\\ijp) to avoid CMake path-length failures.");
