/** One printer: connect, Web Console, start/stop printing (with permission), status, ink, history, reorder, report a problem. */
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { alarmText, deriveStatus, INK_ALARMS, ssidForMac, STATUS_LABEL, type PrinterSnapshot } from "@ijp/shared";
import { api } from "@/lib/api";
import { authoriseControl, check, connect, disconnect, setPrinting, type Connection } from "@/lib/printerNet";
import { C, S } from "@/lib/theme";
import { Button, Card, ErrorNote, Field, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function ConsolePrinterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useQuery({ queryKey: ["console"], queryFn: () => api.console.list() });
  const history = useQuery({ queryKey: ["console-history", id], queryFn: () => api.console.history(id, 7) });
  const p = list.data?.printers.find((x) => x.id === id);
  const [conn, setConn] = useState<Connection | null>(null);
  const [snap, setSnap] = useState<PrinterSnapshot | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [messageNo, setMessageNo] = useState("1");

  useEffect(() => () => void disconnect(conn), [conn]);
  if (!p) return <Loading />;
  const shown = snap ?? p.lastSnapshot;
  const status = snap ? deriveStatus(snap) : p.status;

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  const doConnect = () =>
    run("connect", async () => {
      const c = await connect(p);
      setConn(c);
      setSnap(await check(c));
    });

  const control = (action: "start" | "stop") =>
    Alert.alert(action === "start" ? "Start printing?" : "Stop printing?", `${p.name} · Message ${messageNo}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: action === "start" ? "Start" : "Stop",
        style: action === "stop" ? "destructive" : "default",
        onPress: () =>
          run(action, async () => {
            await authoriseControl(p, action); // server checks Control printers permission (needs internet)
            const c = conn ?? (await connect(p));
            setConn(c);
            await setPrinting(c, action, Number(messageNo) || 1);
            setSnap(await check(c));
          }),
      },
    ]);

  return (
    <Screen>
      <Card accent={C.status[status]}>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ fontWeight: "800", fontSize: 18, flex: 1 }}>{p.name}</Text>
          <Pill label={STATUS_LABEL[status]} colour={C.status[status]} />
        </Row>
        <P muted small>{p.model ?? "Model not read yet"} · Serial {shown?.serial ?? p.serial ?? "—"} · FW {shown?.firmware ?? p.firmware ?? "—"}</P>
        <P small>Wi-Fi MAC {p.mac}{p.connectionType === "printer_wifi" ? ` · ${ssidForMac(p.mac)}` : p.ipAddress ? ` · ${p.ipAddress}` : ""}</P>
        {alarmText(shown) ? <Text style={{ color: C.alarm, fontWeight: "800" }}>{alarmText(shown)}</Text> : null}
        <Row style={{ gap: S.lg }}>
          {(shown?.inkPercent ?? []).map((x, i) => (x == null ? null : <P key={i} small>Head {i + 1}: {x}% ink</P>))}
          {shown?.printCount != null ? <P small>Count {shown.printCount}</P> : null}
        </Row>
        <P muted small>Last checked {p.lastCheckedAt ? new Date(snap?.checkedAt ?? p.lastCheckedAt).toLocaleString("en-AU") : "never"}{p.checkedBy === "gateway" ? " by the Site Gateway" : ""}</P>
      </Card>

      <ErrorNote error={error} />
      <Button title={conn ? "Refresh status" : p.connectionType === "printer_wifi" ? "Connect (joins the printer's Wi-Fi)" : "Connect"} loading={busy === "connect"} onPress={conn ? () => run("connect", async () => setSnap(await check(conn))) : doConnect} />
      <Button
        title="Open Web Console"
        kind="dark"
        onPress={() => run("web", async () => {
          const c = conn ?? (await connect(p));
          setConn(c);
          router.push({ pathname: "/console/web", params: { url: c.webConsoleUrl, printerId: p.id, ssid: c.ssid ?? "" } });
        })}
      />

      {list.data?.canControl ? (
        <Section title="Printing">
          <Field label="Message number" value={messageNo} onChangeText={setMessageNo} keyboardType="number-pad" />
          <Row>
            <View style={{ flex: 1 }}><Button title="Start printing" loading={busy === "start"} onPress={() => control("start")} /></View>
            <View style={{ flex: 1 }}><Button title="Stop printing" kind="danger" loading={busy === "stop"} onPress={() => control("stop")} /></View>
          </Row>
          <P muted small>Start / Stop is sent only over the local network and logged. It doesn't switch the printer's power on or off.</P>
        </Section>
      ) : (
        <P muted small>Start and stop need the Control printers permission from your owner.</P>
      )}

      <Section title="Next steps">
        {(shown?.inkAlarms ?? []).some((a) => a === 1 || a === 2) ? <Button title="Reorder ink" onPress={() => router.push(p.equipmentId ? `/printers/${p.equipmentId}` : "/shop/heads-cartridges-and-ink")} /> : null}
        <Button title="Report a problem" kind="outline" onPress={() => router.push({ pathname: "/support/report", params: { consolePrinterId: p.id, equipmentId: p.equipmentId ?? "" } })} />
        {p.firmwareUpdateAvailable ? <Button title={`Firmware ${p.firmwareUpdateAvailable} — update guide`} kind="outline" onPress={() => router.push("/support/software")} /> : null}
      </Section>

      <Section title="Last 7 days">
        {((history.data?.commands ?? []) as { cmd: { command: string; result: string; at: string; device: string }; by: string | null }[]).slice(0, 20).map((h, i) => (
          <Row key={i} style={{ justifyContent: "space-between" }}>
            <P small>{new Date(h.cmd.at).toLocaleString("en-AU", { dateStyle: "short", timeStyle: "short" })}</P>
            <P small>{h.by ?? h.cmd.device} · {h.cmd.command} · {h.cmd.result}</P>
          </Row>
        ))}
        <P muted small>Alarm codes: {Object.values(INK_ALARMS).slice(1, 9).map((a) => a.label).join(", ")}.</P>
      </Section>
    </Screen>
  );
}
