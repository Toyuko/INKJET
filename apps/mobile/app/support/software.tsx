/**
 * Printer software — plan 09.4 + v3 09.6.
 *  NexLink (Android only): the device is checked first (Android 13+ and 64-bit → V2; 32-bit → old V1 with a
 *  warning; otherwise Printer Console + Web Console). Opens NexLink if it's installed.
 *  Xonnect (Windows PC): questionnaire check here, or the automatic check in the desktop app. Email the link.
 *  Firmware for my printers: update guide first, download logged.
 */
import { useState } from "react";
import { Linking, Platform, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { NEXLINK, WORDING, type XonnectEdition } from "@ijp/shared";
import { api } from "@/lib/api";
import { nexLinkStatus, openNexLink } from "@/lib/printerNet";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function Software() {
  const nl = useQuery({ queryKey: ["nexlink-status"], queryFn: () => nexLinkStatus() });
  const fw = useQuery({ queryKey: ["firmware"], queryFn: () => api.software.firmware() });
  const getNexLink = useMutation({
    mutationFn: async () => {
      const d = nl.data?.device;
      return api.software.nexlink({ platform: Platform.OS, sdkInt: d?.sdkInt, abis: d?.abis });
    },
    onSuccess: (r) => r.url && Linking.openURL(r.url),
  });

  // Xonnect questionnaire (phones can't run Xonnect — they check the PC that will).
  const [device, setDevice] = useState<"desktop" | "laptop" | "windows_tablet">("desktop");
  const [win, setWin] = useState<"11" | "10" | "other">("11");
  const [ram, setRam] = useState("16");
  const [disk, setDisk] = useState("100");
  const [cpu, setCpu] = useState("");
  const [printers, setPrinters] = useState("2");
  const [edition, setEdition] = useState<XonnectEdition>("plus");
  const xon = useMutation({
    mutationFn: () =>
      api.software.xonnectCheck({
        specs: { os: win === "other" ? "linux" : "windows", osVersion: win === "11" ? "Windows 11" : win === "10" ? "Windows 10" : "Other", is64Bit: true, deviceType: device, cpuName: cpu || undefined, ramGb: Number(ram) || 0, freeDiskGb: Number(disk) || 0 },
        printers: Number(printers) || 1,
        edition,
        checkedBy: "questionnaire",
        email: true,
      }),
  });

  const d = nl.data?.decision;
  return (
    <Screen>
      <Section title="NexLink — ANSER's Android app for the SPH">
        <Card accent={d?.offer === "none" ? C.amber : C.green}>
          {nl.data?.device ? <P muted small>This device: {nl.data.device.manufacturer} {nl.data.device.model} · Android API {nl.data.device.sdkInt} · {nl.data.device.abis.join(", ")}</P> : null}
          <P>{d?.message ?? "Checking this device…"}</P>
          {d?.offer === "v1" ? <Text style={{ color: C.alarm }}>{d.warning}</Text> : null}
          {nl.data?.installedV2 || nl.data?.installedV1 ? (
            <>
              <Pill label={nl.data.installedV2 ? `NexLink V2 installed` : "Old NexLink V1 installed"} colour={C.green} />
              <Button title="Open NexLink" onPress={() => void openNexLink()} />
            </>
          ) : null}
          {d && d.offer !== "none" && !nl.data?.installedV2 ? (
            <Button title={d.offer === "v2" ? `Get NexLink ${NEXLINK.v2.version}` : "Get NexLink V1 (32-bit)"} onPress={() => getNexLink.mutate()} loading={getNexLink.isPending} />
          ) : null}
          {getNexLink.data?.locked ? <P style={{ color: C.amber }}>{getNexLink.data.locked}</P> : null}
          {getNexLink.data?.installSteps ? getNexLink.data.installSteps.map((s, i) => <P key={i} small>{i + 1}. {s}</P>) : null}
          <ErrorNote error={getNexLink.error} />
        </Card>
        {d?.offer === "none" ? <Button title="Use the Printer Console instead" kind="outline" onPress={() => router.push("/console")} /> : null}
      </Section>

      <Section title="Xonnect — ANSER's Windows software for many printers">
        <Card>
          <P small>Xonnect runs on a capable Windows desktop, laptop or high-spec Windows tablet — not on phones, Android tablets or iPads. The INKJETPRINT desktop app checks the PC automatically. From here, answer a few questions and we'll email the link if it passes.</P>
          <Choice value={device} onChange={setDevice} options={[{ value: "desktop", label: "Desktop" }, { value: "laptop", label: "Laptop" }, { value: "windows_tablet", label: "Windows tablet" }]} />
          <Choice value={win} onChange={setWin} options={[{ value: "11", label: "Windows 11" }, { value: "10", label: "Windows 10" }, { value: "other", label: "Other" }]} />
          <Row>
            <View style={{ flex: 1 }}><Field label="Memory (GB)" value={ram} onChangeText={setRam} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Free disk (GB)" value={disk} onChangeText={setDisk} keyboardType="number-pad" /></View>
          </Row>
          <Field label="Processor" value={cpu} onChangeText={setCpu} placeholder="e.g. Intel Core i5-1135G7" />
          <Row>
            <View style={{ flex: 1 }}><Field label="Printers" value={printers} onChangeText={setPrinters} keyboardType="number-pad" /></View>
            <View style={{ flex: 2 }}><Choice value={edition} onChange={setEdition} options={[{ value: "lite", label: "Lite (1)" }, { value: "plus", label: "Plus (≤99)" }, { value: "pro", label: "Pro" }]} /></View>
          </Row>
          <Button title="Check this PC" kind="dark" onPress={() => xon.mutate()} loading={xon.isPending} />
          {xon.data ? (
            xon.data.check.passed ? (
              <P style={{ color: C.greenDark }}>Passed. We've emailed you the download link (767 MB) and the install manual.</P>
            ) : (
              <>
                {xon.data.check.problems.map((p) => <P key={p} style={{ color: C.alarm }}>✕ {p}</P>)}
                <P small>{xon.data.offer}</P>
              </>
            )
          ) : null}
          {xon.data?.check.warnings.map((w) => <P key={w} muted small>• {w}</P>)}
          <ErrorNote error={xon.error} />
        </Card>
      </Section>

      <Section title="Firmware for my printers">
        {(fw.data ?? []).map((f) => (
          <Card key={f.family}>
            <Text style={{ fontWeight: "700" }}>{f.label}</Text>
            <P muted small>Read first: {f.guide}. {WORDING.firmwareCaution}</P>
            {f.locked ? <P small style={{ color: C.amber }}>🔒 For registered owners of this model.</P> : <Button title="Download" kind="outline" onPress={async () => Linking.openURL((await api.software.firmwareLink(f.family)).url)} />}
          </Card>
        ))}
      </Section>
    </Screen>
  );
}
