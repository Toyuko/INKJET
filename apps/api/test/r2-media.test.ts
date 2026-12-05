import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guessContentType, sanitizeCatalogueKey, serveCatalogueMedia } from "../src/lib/r2-media";

describe("r2-media sanitizeCatalogueKey", () => {
  it("allows catalogue product keys", () => {
    assert.equal(sanitizeCatalogueKey("catalogue/products/anser-x1.png"), "catalogue/products/anser-x1.png");
  });
  it("rejects path traversal and private prefixes", () => {
    assert.equal(sanitizeCatalogueKey("catalogue/../uploads/secret.pdf"), null);
    assert.equal(sanitizeCatalogueKey("uploads/po/u/x.pdf"), null);
    assert.equal(sanitizeCatalogueKey("catalogue/brand/../../etc/passwd"), null);
  });
  it("rejects empty and overlong keys", () => {
    assert.equal(sanitizeCatalogueKey(""), null);
    assert.equal(sanitizeCatalogueKey("catalogue/" + "a".repeat(600)), null);
  });
});

describe("r2-media serveCatalogueMedia", () => {
  it("403 for non-catalogue keys", async () => {
    const res = await serveCatalogueMedia({ get: async () => null }, "/media/uploads/secret.pdf");
    assert.equal(res.status, 403);
  });
  it("404 when object missing", async () => {
    const res = await serveCatalogueMedia({ get: async () => null }, "/media/catalogue/products/missing.png");
    assert.equal(res.status, 404);
  });
  it("200 with content-type for found object", async () => {
    const body = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode("img"));
        c.close();
      },
    });
    const res = await serveCatalogueMedia(
      { get: async () => ({ body, httpMetadata: { contentType: "image/png" } }) },
      "/media/catalogue/products/anser-x1.png",
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/png");
  });
  it("guesses jpeg type", () => {
    assert.equal(guessContentType("catalogue/products/a.jpg"), "image/jpeg");
  });
});
