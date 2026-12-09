import assert from "node:assert/strict";
import test from "node:test";
import { constantTimeEqual, edgeSecretConfigured, isPlausibleClientIp, visitorIpFromEdgeHeaders } from "../src/edgeProxy";

test("client IP validation accepts single IPv4/IPv6 literals only", () => {
  for (const ok of ["203.0.113.9", "10.0.0.1", "2001:db8::1", "::1", "::ffff:203.0.113.9"]) assert.equal(isPlausibleClientIp(ok), true, ok);
  for (const bad of ["", "local", "256.1.1.1", "1.2.3", "1.2.3.4, 5.6.7.8", "1.2.3.4:80", "example.com", "a".repeat(46), "<script>"]) {
    assert.equal(isPlausibleClientIp(bad), false, bad);
  }
});

test("edge secret must be at least 32 characters", () => {
  assert.equal(edgeSecretConfigured(undefined), false);
  assert.equal(edgeSecretConfigured(""), false);
  assert.equal(edgeSecretConfigured("short"), false);
  assert.equal(edgeSecretConfigured("x".repeat(32)), true);
});

test("constant-time compare", () => {
  assert.equal(constantTimeEqual("abc", "abc"), true);
  assert.equal(constantTimeEqual("abc", "abd"), false);
  assert.equal(constantTimeEqual("abc", "abcd"), false);
  assert.equal(constantTimeEqual("", ""), true);
});

test("visitor IP: x-real-ip first, then first X-Forwarded-For hop, never junk", () => {
  const h = (m: Record<string, string>) => (n: string) => m[n] ?? null;
  assert.equal(visitorIpFromEdgeHeaders(h({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" })), "203.0.113.9");
  assert.equal(visitorIpFromEdgeHeaders(h({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" })), "198.51.100.1");
  assert.equal(visitorIpFromEdgeHeaders(h({ "x-real-ip": "nonsense" })), null);
  assert.equal(visitorIpFromEdgeHeaders(h({})), null);
});
