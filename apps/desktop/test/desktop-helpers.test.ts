import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractMacFromText, macFromSsid, normaliseMac, parseArpTable, SOFT_AP_IP, ssidForMac, webConsoleUrl } from "@ijp/shared";
import { isAllowedDownloadUrl, safeDownloadName } from "../src/lib/download-policy.ts";
import { clampGatewayInterval, inShift } from "../src/lib/shift.ts";

describe("MAC parsing (desktop console)", () => {
  it("normalises and extracts MAC / NEX SSID", () => {
    assert.equal(normaliseMac("a1:b2:c3:d4:e5:f6"), "A1:B2:C3:D4:E5:F6");
    assert.equal(extractMacFromText("Wi-Fi NEX-A1B2C3D4E5F6 ready"), "A1:B2:C3:D4:E5:F6");
    // Shared helper keeps colon form in the SSID string (matches app usage).
    assert.equal(ssidForMac("A1B2C3D4E5F6"), "NEX-A1:B2:C3:D4:E5:F6");
    assert.equal(macFromSsid("NEX-A1B2C3D4E5F6"), "A1:B2:C3:D4:E5:F6");
  });

  it("parses ARP table rows for IP resolution", () => {
    const text = `
Interface: 192.168.1.10
  192.168.1.50           a1-b2-c3-d4-e5-f6     dynamic
`;
    const rows = parseArpTable(text);
    assert.ok(rows.some((r) => r.ip === "192.168.1.50" && normaliseMac(r.mac) === "A1:B2:C3:D4:E5:F6"));
  });

  it("builds Soft AP web console URL", () => {
    assert.equal(webConsoleUrl({ mac: "A1:B2:C3:D4:E5:F6", connectionType: "printer_wifi", ipAddress: null }), `http://${SOFT_AP_IP}/`);
    assert.equal(webConsoleUrl({ mac: "A1:B2:C3:D4:E5:F6", connectionType: "ethernet", ipAddress: "192.168.1.50" }), "http://192.168.1.50/");
  });
});

describe("Site Gateway helpers", () => {
  it("clamps interval to 30s–15m", () => {
    assert.equal(clampGatewayInterval(10), 30);
    assert.equal(clampGatewayInterval(60), 60);
    assert.equal(clampGatewayInterval(9999), 900);
  });

  it("respects shift hours including overnight wrap", () => {
    const day = new Date("2026-12-05T10:00:00");
    assert.equal(inShift({ shiftHoursOnly: true, shiftStart: "06:00", shiftEnd: "18:00" }, day), true);
    assert.equal(inShift({ shiftHoursOnly: true, shiftStart: "06:00", shiftEnd: "18:00" }, new Date("2026-12-05T22:00:00")), false);
    assert.equal(inShift({ shiftHoursOnly: true, shiftStart: "22:00", shiftEnd: "06:00" }, new Date("2026-12-05T23:00:00")), true);
    assert.equal(inShift({ shiftHoursOnly: false }, new Date("2026-12-05T03:00:00")), true);
  });
});

describe("Download policy", () => {
  it("allows https and localhost http only", () => {
    assert.equal(isAllowedDownloadUrl("https://cdn.example/file.bin"), true);
    assert.equal(isAllowedDownloadUrl("http://localhost:8787/v1/x"), true);
    assert.equal(isAllowedDownloadUrl("http://evil.example/x"), false);
    assert.equal(isAllowedDownloadUrl("file:///C:/Windows/System32/cmd.exe"), false);
  });

  it("sanitises download names", () => {
    assert.equal(safeDownloadName("../evil.exe"), ".._evil.exe");
    assert.ok(!safeDownloadName("ok name (1).bin").includes("/"));
  });
});
