/**
 * Printer Console — v3 09.5. Every saved printer by Wi-Fi MAC, its status, and one tap to connect.
 *  - Set-up A (printer's own Wi-Fi): "Check all" joins each NEX-<MAC> in turn (open Soft AP needs no password).
 *  - Set-up B (site Wi-Fi / Ethernet): refreshed live every 15 s while the screen is open — no Soft AP password.
 *  - Site Gateway: status reported by the desktop app on a site PC — so managers can check from anywhere.
 *  - This screen never sends start/stop; detail screen does that only with Control printers permission.
 */
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { STATUS_LABEL, type ConsolePrinter, type PrinterSnapshot } from "@ijp/shared";
import { api } from "@/lib/api";
import { anser, checkAll, flushConsoleQueue } from "@/lib/printerNet";
import { C, S } from "@/lib/theme";
import { Button, Card, Empty, ErrorNote, Loading, P, Pill, Row, Section } from "@/components/ui";
import { PrinterNet } from "../../modules/printer-net";
import React from "react";

function ago(iso: string | null) {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString("en-AU");
}

function PrinterCard({ p, live }: { p: ConsolePrinter; live?: PrinterSnapshot | Error }) {
  const status = live instanceof Error ? "not_reachable" : p.status;
  const ink = (live && !(live instanceof Error) ? live.inkPercent : p.inkPercent)?.filter((x) => x != null) as number[] | undefined;
  return (
    <Card accent={C.status[status]} onPress={() => router.push(`/console/${p.id}`)}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ fontWeight: "800", fontSize: 16, flex: 1 }}>{p.name}</Text>
        <Pill label={STATUS_LABEL[status]} colour={C.status[status]} />
      </Row>
      <P muted small>{[p.line, p.model, p.mac].filter(Boolean).join(" · ")}</P>
      {p.alarmText ? <Text style={{ color: C.alarm, fontWeight: "700" }}>{p.alarmText}</Text> : null}
      <Row style={{ justifyContent: "space-between" }}>
        <P small>{ink?.length ? `Ink ${ink.map((x) => `${x}%`).join(" / ")}` : "Ink —"}</P>
        <P muted small>{p.checkedBy === "gateway" ? "Site Gateway" : p.checkedBy ?? ""} · {ago(p.lastCheckedAt)}</P>
      </Row>
      {p.firmwareUpdateAvailable ? <Pill label={`Firmware ${p.firmwareUpdateAvailable} available`} colour={C.amber} /> : null}
    </Card>
  );
}

export default function Console() {
  const q = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), refetchInterval: 30_000 });
  const [live, setLive] = useState<Record<string, PrinterSnapshot | Error>>({});
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const printers = q.data?.printers ?? [];
  const softAp = printers.filter((p) => p.connectionType === "printer_wifi");
  // Site Wi-Fi / Ethernet — read-only status without Soft AP password (IP optional: we scan by MAC).
  const lan = printers.filter((p) => p.connectionType !== "printer_wifi");

  // Set-up B: refresh LAN printers every 15 s while this screen is open (no Soft AP join).
  useFocusEffect(
    React.useCallback(() => {
      if (!lan.length || !PrinterNet.available) return;
      let stop = false;
      let scanCache: Awaited<ReturnType<typeof anser.scan>> | null = null;
      const tick = async () => {
        for (const p of lan) {
          if (stop) return;
          let host = p.ipAddress;
          if (!host) {
            scanCache ??= await anser.scan().catch(() => []);
            host = scanCache.find((f) => f.mac === p.mac)?.ip ?? null;
            if (host) void api.console.update(p.id, { ipAddress: host }).catch(() => undefined);
          }
          if (!host) continue;
          const s = await anser.snapshot(host);
          setLive((x) => ({ ...x, [p.id]: s }));
          await api.console.snapshots([{ printerId: p.id, snapshot: s }]).catch(() => undefined);
        }
      };
      void tick();
      const t = setInterval(tick, 15_000);
      return () => {
        stop = true;
        clearInterval(t);
      };
    }, [lan.map((p) => `${p.id}:${p.ipAddress ?? ""}`).join(",")]),
  );

  useEffect(() => {
    void flushConsoleQueue();
  }, []);

  async function runCheckAll() {
    setChecking(true);
    setError(null);
    try {
      await checkAll(softAp, (id, r) => setLive((x) => ({ ...x, [id]: r })));
      await q.refetch();
    } catch (e) {
      setError(e);
    } finally {
      setChecking(false);
    }
  }

  if (q.isLoading) return <Loading />;
  return (
    <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.md }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}>
      <ErrorNote error={q.error ?? error} />
      {(q.data?.gateways ?? []).length ? (
        <Card style={{ backgroundColor: C.dark }}>
          {(q.data?.gateways ?? []).map((g) => (
            <Row key={g.id} style={{ justifyContent: "space-between" }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{g.name}</Text>
              <Pill label={g.online ? "Site Gateway online" : "Gateway offline"} colour={g.online ? C.green : C.amber} />
            </Row>
          ))}
          <Text style={{ color: "#aaa", fontSize: 12 }}>Printers watched by a Site Gateway update on their own — check them from anywhere.</Text>
        </Card>
      ) : null}

      <Row>
        {softAp.length ? <View style={{ flex: 1 }}><Button title={checking ? "Checking…" : `Check Soft AP (${softAp.length})`} onPress={runCheckAll} loading={checking} kind="dark" /></View> : null}
        {q.data?.canManage ? <View style={{ flex: 1 }}><Button title="Add a printer" onPress={() => router.push("/console/add")} /></View> : null}
      </Row>
      {lan.length ? <P muted small>Site Wi-Fi / Ethernet printers refresh automatically here — no Soft AP password needed. Soft AP printers show last Site Gateway / phone status until you check them.</P> : null}
      {softAp.length ? <P muted small>Check Soft AP joins each NEX-… network in turn (open Soft AP needs no password), reads status, then rejoins your Wi-Fi. A few seconds per printer.</P> : null}

      {!printers.length ? (
        <Empty title="No printers saved yet" body="Add each printer once by its Wi-Fi MAC (on the dongle label). Your whole team sees it on every phone, tablet and PC." />
      ) : (
        <Section title={`${printers.length} printer${printers.length > 1 ? "s" : ""}`}>
          {printers.map((p) => <PrinterCard key={p.id} p={p} live={live[p.id]} />)}
        </Section>
      )}
      <Button title="Site Gateways" kind="outline" onPress={() => router.push("/console/gateways")} />
    </ScrollView>
  );
}
