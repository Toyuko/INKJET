import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createResendProvider } from "../src/services/email/providers/resend";
import { verifyAccountEmail } from "../src/services/email/templates/verify-account";

describe("Resend provider", () => {
  it("returns missing key error without calling network", async () => {
    const p = createResendProvider({ apiKey: "", from: "INKJETPRINT <onboarding@resend.dev>" });
    const r = await p.send({ to: "a@example.com", subject: "Verify your INKJETPRINT account", text: "x" });
    assert.equal(r.ok, false);
    assert.equal(r.error, "RESEND_API_KEY missing");
  });

  it("posts to Resend API and hides failure details to token-free messages", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: "daily_quota_exceeded" }), { status: 429 })) as typeof fetch;
    try {
      const p = createResendProvider({ apiKey: "re_test", from: "INKJETPRINT <onboarding@resend.dev>" });
      const r = await p.send({ to: "a@example.com", subject: "Verify your INKJETPRINT account", text: "hello" });
      assert.equal(r.ok, false);
      assert.match(r.error ?? "", /daily_quota|429|quota/i);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("verify account template", () => {
  it("uses required subject and does not include prices", () => {
    const tpl = verifyAccountEmail({ verifyUrl: "https://example.test/verify?token=abc", expiresHint: "in about 24 hours" });
    assert.equal(tpl.subject, "Verify your INKJETPRINT account");
    assert.match(tpl.html, /Verify email/);
    assert.doesNotMatch(tpl.html + tpl.text, /\$|GST|RRP|dealer/i);
    assert.match(tpl.html, /INKJET/);
    assert.match(tpl.text, /https:\/\/example\.test\/verify/);
  });
});
