import assert from "node:assert/strict";
import test from "node:test";
import { EDGE_CLIENT_IP_HEADER, EDGE_PROXY_KEY_HEADER } from "@ijp/shared";
import { isApiPassthroughPath, upstreamHeaders, upstreamUrl } from "./edge-proxy";

const SECRET = "k".repeat(40);

test("only the API passthrough paths are proxied", () => {
  for (const p of ["/v1", "/v1/prices", "/api/auth", "/api/auth/sign-in/email"]) assert.equal(isApiPassthroughPath(p), true, p);
  for (const p of ["/", "/v10", "/v1x/a", "/api/staging-status", "/api/authx", "/products"]) assert.equal(isApiPassthroughPath(p), false, p);
});

test("visitor IP and key are added when the secret is set", () => {
  const out = upstreamHeaders(new Headers({ "x-real-ip": "203.0.113.9", cookie: "a=b" }), SECRET);
  assert.equal(out.get(EDGE_CLIENT_IP_HEADER), "203.0.113.9");
  assert.equal(out.get(EDGE_PROXY_KEY_HEADER), SECRET);
  assert.equal(out.get("cookie"), "a=b", "other headers pass through untouched");
});

test("client-sent trust headers are always stripped", () => {
  const spoofed = new Headers({ [EDGE_CLIENT_IP_HEADER]: "1.1.1.1", [EDGE_PROXY_KEY_HEADER]: "guess", "x-real-ip": "203.0.113.9" });
  const withSecret = upstreamHeaders(spoofed, SECRET);
  assert.equal(withSecret.get(EDGE_CLIENT_IP_HEADER), "203.0.113.9");
  assert.equal(withSecret.get(EDGE_PROXY_KEY_HEADER), SECRET);
  const noSecret = upstreamHeaders(spoofed, undefined);
  assert.equal(noSecret.get(EDGE_CLIENT_IP_HEADER), null);
  assert.equal(noSecret.get(EDGE_PROXY_KEY_HEADER), null);
});

test("no secret header is sent when the visitor IP is unknown or the secret is too short", () => {
  assert.equal(upstreamHeaders(new Headers({}), SECRET).get(EDGE_PROXY_KEY_HEADER), null);
  assert.equal(upstreamHeaders(new Headers({ "x-real-ip": "203.0.113.9" }), "short").get(EDGE_PROXY_KEY_HEADER), null);
});

test("upstream URL keeps the path and query", () => {
  assert.equal(upstreamUrl("https://api.example.test", "/v1/abn/123", "?x=1")?.toString(), "https://api.example.test/v1/abn/123?x=1");
  assert.equal(upstreamUrl("https://api.example.test/", "/api/auth/session", "")?.toString(), "https://api.example.test/api/auth/session");
  assert.equal(upstreamUrl(null, "/v1/x", ""), null);
});
