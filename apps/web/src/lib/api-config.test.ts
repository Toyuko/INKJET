/** API config resolution — `pnpm --filter @ijp/web exec tsx src/lib/api-config.test.ts` */
import assert from "node:assert/strict";
import { resolveApiBaseUrl } from "./api-config";

assert.equal(resolveApiBaseUrl({}).mode, "local");
assert.equal(resolveApiBaseUrl({}).baseUrl, "http://localhost:8787");

assert.equal(resolveApiBaseUrl({ VERCEL: "1" }).mode, "vercel-without-api");
assert.equal(resolveApiBaseUrl({ VERCEL: "1" }).baseUrl, null);

assert.equal(
  resolveApiBaseUrl({ VERCEL: "1", API_URL: "http://localhost:8787" }).mode,
  "vercel-without-api",
);

const staging = resolveApiBaseUrl({
  VERCEL: "1",
  API_URL: "https://staging-api.inkjetprint.com.au",
});
assert.equal(staging.mode, "staging-ready");
assert.equal(staging.rewriteEnabled, true);
assert.ok(staging.trustedOriginsHint.includes("https://inkjetprint.vercel.app"));

const workers = resolveApiBaseUrl({
  VERCEL: "1",
  API_URL: "https://inkjetprint-api-staging.ijp-touy.workers.dev",
});
assert.equal(workers.mode, "staging-ready");
assert.equal(workers.rewriteEnabled, true);

console.log("api-config checks ok");