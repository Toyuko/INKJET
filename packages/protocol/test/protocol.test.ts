import { test } from "node:test";
import assert from "node:assert/strict";
import { crc16, encode, decode, decodeStream, toHex, fromHex, toBase64, fromBase64, CMD, parseMacIpSerial, parseStatus, parsePrintingStatus, setPrintingRequest, AnserClient, type Transport } from "../src/index";

test("CRC16 matches ANSER section 15 sample (6A91)", () => {
  assert.equal(crc16(new Uint8Array([0x03, 0x64, 0x00, 0x02, 0x03, 0xa7])).toString(16).toUpperCase(), "6A91");
});

test("UDP network scan request matches section 2.1 example byte for byte", () => {
  assert.equal(toHex(encode(CMD.GET_IP, undefined, { transport: "udp" })), "00 00 00 00 00 06 00 64 00 02 00 33 90 06");
});

test("TCP alarm request matches section 1.2 example", () => {
  assert.equal(toHex(encode(CMD.GET_ALARM, undefined, { transport: "tcp" })), "00 00 00 00 00 06 00 64 00 02 00 7F");
});

test("RS-485 frame matches section 2.1 example", () => {
  assert.equal(toHex(encode(CMD.GET_IP, undefined, { transport: "rs485" })), "00 64 00 02 00 33 90 06");
});

test("decodes the section 2.1 UDP scan reply (192.168.82.8)", () => {
  const reply = fromHex("00 00 00 00 00 12 00 64 00 0E 00 33 31 39 32 2E 31 36 38 2E 38 32 2E 38 01 3F");
  const { frame } = decode(reply, "udp", false);
  assert.equal(frame.cmd, 0x33);
  assert.equal(new TextDecoder().decode(frame.data), "192.168.82.8");
});

test("decodes the section 1.2 TCP alarm reply", () => {
  const { frame } = decode(fromHex("00 00 00 00 00 08 00 64 00 04 00 7F 00 00"), "tcp");
  assert.deepEqual(Array.from(frame.data), [0, 0]);
});

test("UDP checksum is verified", () => {
  const good = encode(CMD.GET_IP, undefined, { transport: "udp" });
  const bad = good.slice();
  const last = bad.length - 1;
  bad[last] = (bad[last] ?? 0) ^ 0xff;
  assert.throws(() => decode(bad, "udp"), /Checksum/);
});

test("Get MAC, IP and Serial (20h+0100h) request and reply", () => {
  assert.equal(toHex(encode(CMD.EXT, new Uint8Array([0x01, 0x00]), { transport: "tcp" })), "00 00 00 00 00 08 00 64 00 04 00 20 01 00");
  const data = new Uint8Array([0x01, 0x00, ...new TextEncoder().encode("192.168.83.1#3c:33:32:00:17:2e#1267642")]);
  assert.deepEqual(parseMacIpSerial(data), { ip: "192.168.83.1", mac: "3C:33:32:00:17:2E", serial: "1267642" });
});

test("A7h status parses the section 3.7 example", () => {
  const head = fromHex("00 00 58 31 00 56 31 30 01 00 63 01 00 13 57 BA 00 00 03 76 00 00 00 01 00 00 01 0B 00 00");
  const disc0 = new Uint8Array(555);
  disc0[2] = 64;
  const disc1 = new Uint8Array(555);
  disc1[2] = 100;
  const s = parseStatus(new Uint8Array([...head, ...disc0, ...disc1]));
  assert.equal(s.model, "X1");
  assert.equal(s.hardware, "V10");
  assert.equal(s.firmware, "01.000.99.001");
  assert.equal(s.serial, "1267642");
  assert.equal(s.areaCode, 886);
  assert.equal(s.deviceId, 267);
  assert.deepEqual(s.inkPercent, [64, 100]);
});

test("45h printing status block", () => {
  const block = new Uint8Array(68);
  const dv = new DataView(block.buffer);
  dv.setUint32(16, 4);
  dv.setUint32(20, 5);
  dv.setUint32(24, 60);
  dv.setUint32(28, 100);
  dv.setUint32(32, 0x3a98); // 150 m/min
  const st = parsePrintingStatus(new Uint8Array([1, ...block]));
  assert.equal(st.length, 1);
  assert.equal(st[0]!.printCount, 4);
  assert.equal(st[0]!.lineSpeedMpm, 150);
});

test("46h set printing request: PDU length 0x0009", () => {
  const req = encode(CMD.SET_PRINTING_STATUS, setPrintingRequest(3, "start"), { transport: "tcp" });
  assert.equal(toHex(req), "00 00 00 00 00 0D 00 64 00 09 00 46 00 03 00 00 00 00 00");
});

test("stream splitting and base64 round trip", () => {
  const a = encode(CMD.GET_ALARM, undefined, { transport: "tcp" });
  const { frames, rest } = decodeStream(new Uint8Array([...a, ...a, 0x00, 0x00]));
  assert.equal(frames.length, 2);
  assert.equal(rest.length, 2);
  const b = fromHex("00 01 02 FE FF 10 20");
  assert.deepEqual(Array.from(fromBase64(toBase64(b))), Array.from(b));
});

test("client scan and snapshot against a fake printer", async () => {
  const reply = (cmd: number, data: Uint8Array) => encode(cmd, data, { transport: "tcp" });
  const fake: Transport = {
    async udpBroadcast() {
      const data = new Uint8Array([0x01, 0x00, ...new TextEncoder().encode("192.168.1.40#3C:33:32:00:17:2E#99")]);
      return [{ host: "192.168.1.40", data: encode(CMD.EXT, data, { transport: "udp" }) }];
    },
    async tcpRequest(_h, _p, payload) {
      const cmd = payload[11]!;
      if (cmd === CMD.GET_STATUS) {
        const d = new Uint8Array(30 + 555 * 2);
        d.set([0x00, 0x53, 0x50, 0x48], 0);
        d[30 + 2] = 12;
        return reply(cmd, d);
      }
      if (cmd === CMD.GET_ALARM) return reply(cmd, new Uint8Array([1, 0]));
      if (cmd === CMD.GET_PRINTING_STATUS) return reply(cmd, new Uint8Array([0]));
      return reply(CMD.ERROR, new Uint8Array([0x0b]));
    },
  };
  const c = new AnserClient(fake, { source: "phone" });
  const found = await c.scan();
  assert.equal(found[0]!.mac, "3C:33:32:00:17:2E");
  const snap = await c.snapshot("192.168.1.40");
  assert.equal(snap.reachable, true);
  assert.equal(snap.model, "SPH");
  assert.deepEqual(snap.inkAlarms, [1, 0]);
  assert.equal(snap.inkPercent?.[0], 12);
  await assert.rejects(() => c.setPrinting("192.168.1.40", "start", 1), /Unknown command/);
});
