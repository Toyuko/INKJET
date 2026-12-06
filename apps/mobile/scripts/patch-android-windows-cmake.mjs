/**
 * After `expo prebuild`, patch the generated Android app build.gradle so Windows
 * CMake/ninja builds do not fail on MAX_PATH when object dirs mirror absolute
 * source paths (react-native-gesture-handler / screens / safe-area-context).
 *
 * Usage (from apps/mobile):
 *   node ./scripts/patch-android-windows-cmake.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const gradle = join(root, "android", "app", "build.gradle");
const props = join(root, "android", "gradle.properties");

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
