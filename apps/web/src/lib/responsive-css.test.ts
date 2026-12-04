/** Responsive breakpoint presence — `pnpm --filter @ijp/web exec tsx src/lib/responsive-css.test.ts` */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const css = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "../app/globals.css"),
  "utf8",
);

for (const bp of ["1366px", "900px", "820px", "560px", "390px"]) {
  assert.match(css, new RegExp(`@media \\(max-width: ${bp}\\)`), `missing breakpoint ${bp}`);
}

assert.match(css, /\.hero-visual/);
assert.match(css, /\.category-grid/);
assert.match(css, /\.download-grid/);
assert.match(css, /--green:\s*#78be20/i);
assert.match(css, /--black:\s*#141414/i);

console.log("responsive-css checks ok — breakpoints 1366/900/820/560/390 present");
