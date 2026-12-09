/** Audit O1 / O1b: per-visitor rate-limit identity behind the website proxy, and a KV limiter that can't 500. */
import assert from "node:assert/strict";
import test from "node:test";
import { EDGE_CLIENT_IP_HEADER, EDGE_PROXY_KEY_HEADER } from "@ijp/shared";
import { clientIpFromHeaders } from "../src/lib/security";
import { bindCloudflareQueueEnv, cloudflareQueueBackend } from "../src/lib/queue-cloudflare";

const SECRET = "s".repeat(40);
const VERCEL_EGRESS = "198.51.100.77";
const VISITOR = "203.0.113.9";

test("trusted proxy header wins over the Vercel egress IP when the secret matches", () => {
  const ip = clientIpFromHeaders({
    trustProxy: true,
    edgeSecret: SECRET,
    headers: { "cf-connecting-ip": VERCEL_EGRESS, [EDGE_PROXY_KEY_HEADER]: SECRET, [EDGE_CLIENT_IP_HEADER]: VISITOR },
  });
  assert.equal(ip, VISITOR);
});

test("a wrong, missing or partial secret is ignored (direct callers can't spoof their IP)", () => {
  for (const key of ["wrong".padEnd(40, "x"), undefined, SECRET.slice(0, 39), `${SECRET}x`]) {
    const ip = clientIpFromHeaders({
      trustProxy: true,
      edgeSecret: SECRET,
      headers: { "cf-connecting-ip": VERCEL_EGRESS, [EDGE_PROXY_KEY_HEADER]: key, [EDGE_CLIENT_IP_HEADER]: VISITOR },
    });
    assert.equal(ip, VERCEL_EGRESS, String(key));
  }
});

test("header is ignored when the API has no (or a too-short) secret configured", () => {
  for (const edgeSecret of [undefined, "", "short"]) {
    const ip = clientIpFromHeaders({
      trustProxy: true,
      edgeSecret,
      headers: { "cf-connecting-ip": VERCEL_EGRESS, [EDGE_PROXY_KEY_HEADER]: edgeSecret, [EDGE_CLIENT_IP_HEADER]: VISITOR },
    });
    assert.equal(ip, VERCEL_EGRESS);
  }
});

test("a malformed forwarded IP falls back to CF-Connecting-IP even with the right secret", () => {
  const ip = clientIpFromHeaders({
    trustProxy: true,
    edgeSecret: SECRET,
    headers: { "cf-connecting-ip": VERCEL_EGRESS, [EDGE_PROXY_KEY_HEADER]: SECRET, [EDGE_CLIENT_IP_HEADER]: "1.2.3.4, 5.6.7.8" },
  });
  assert.equal(ip, VERCEL_EGRESS);
});

function fakeKv(opts: { failGet?: boolean; failPut?: boolean } = {}) {
  const store = new Map<string, string>();
  let puts = 0;
  return {
    store,
    get puts() {
      return puts;
    },
    kv: {
      async get(k: string) {
        if (opts.failGet) throw new Error("KV get failed");
        return store.get(k) ?? null;
      },
      async put(k: string, v: string) {
        puts++;
        if (opts.failPut) throw new Error("KV put() limit exceeded for the day.");
        store.set(k, v);
      },
    },
  };
}

test("KV limiter: allows up to the limit, then blocks without spending more writes", async () => {
  const f = fakeKv();
  bindCloudflareQueueEnv({ RATE_LIMIT_KV: f.kv });
  const results = [];
  for (let i = 0; i < 5; i++) results.push(await cloudflareQueueBackend.hit("abn:203.0.113.9", 3, 3600));
  assert.deepEqual(results, [true, true, true, false, false]);
  assert.equal(f.puts, 3, "over-limit requests don't write");
});

test("KV limiter fails open when KV reads or writes throw (free-plan write cap)", async () => {
  for (const o of [{ failGet: true }, { failPut: true }]) {
    bindCloudflareQueueEnv({ RATE_LIMIT_KV: fakeKv(o).kv });
    assert.equal(await cloudflareQueueBackend.hit("ml:203.0.113.9", 10, 3600), true, JSON.stringify(o));
  }
  bindCloudflareQueueEnv({});
});
