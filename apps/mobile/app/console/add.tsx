/** Add a printer to the console: scan the dongle label, type the MAC, or (Android) pick a nearby NEX- network. */
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { macFromSsid, normaliseMac, ssidForMac, type ConnectionType } from "@ijp/shared";
import { api, queryClient } from "@/lib/api";
import { anser } from "@/lib/printerNet";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";
import { PrinterNet } from "../../modules/printer-net";

export default function AddPrinter() {
  const params = useLocalSearchParams<{ mac?: string }>();
  const [name, setName] = useState("");
  const [mac, setMac] = useState(params.mac ?? "");
  const [conn, setConn] = useState<ConnectionType>("printer_wifi");
  const [ip, setIp] = useState("");
  const [password, setPassword] = useState("");
  const [siteId, setSiteId] = useState<string | null>(null);
  const [lineId, setLineId] = useState<string | null>(null);
  const [equipmentId, setEquipmentId] = useState<string | null>(null);
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites() });
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list() });
  const nearby = useQuery({ queryKey: ["nex-nearby"], queryFn: () => PrinterNet.scanNexNetworks(), enabled: PrinterNet.available });
  const [found, setFound] = useState<{ ip: string; mac: string; serial: string }[]>([]);

  useEffect(() => {
    if (params.mac) setMac(params.mac);
  }, [params.mac]);

  const save = useMutation({
    mutationFn: () => api.console.add({ name: name.trim(), mac, connectionType: conn, ipAddress: conn === "printer_wifi" ? undefined : ip || undefined, siteId: siteId ?? undefined, lineId: lineId ?? undefined, equipmentId: equipmentId ?? undefined, wifiPassword: password || undefined }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["console"] });
      router.back();
    },
  });

  const normalised = normaliseMac(mac);
  const site = sites.data?.find((s) => s.id === siteId);

  return (
    <Screen>
      <Field label="Name" placeholder="Line 2 – SPH" value={name} onChangeText={setName} />
      <Field label="Wi-Fi dongle MAC" placeholder="3C:33:32:00:17:2E" value={mac} onChangeText={setMac} autoCapitalize="characters" autoCorrect={false} hint={normalised ? `Printer Wi-Fi: ${ssidForMac(normalised)}` : "12 characters, printed on the dongle label."} />
      <Button title="Scan the dongle label" kind="outline" onPress={() => router.push({ pathname: "/scan", params: { mode: "mac", returnTo: "/console/add" } })} />

      {(nearby.data ?? []).length ? (
        <Section title="Printers nearby">
          {(nearby.data ?? []).map((n) => (
            <Card key={n.ssid} onPress={() => setMac(macFromSsid(n.ssid) ?? "")}>
              <Text style={{ fontWeight: "700" }}>{n.ssid}</Text>
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="How it connects">
        <Choice value={conn} onChange={setConn} options={[{ value: "printer_wifi", label: "Printer's own Wi-Fi" }, { value: "site_wifi", label: "Site Wi-Fi" }, { value: "ethernet", label: "Ethernet" }]} />
        {conn === "printer_wifi" ? (
          <>
            <P muted small>Most SPH printers run their own Wi-Fi (NEX- + MAC). The Web Console is at 192.168.83.1.</P>
            <Field label="Printer Wi-Fi password (only if one is set)" value={password} onChangeText={setPassword} secureTextEntry />
          </>
        ) : (
          <>
            <Field label="IP address (optional)" placeholder="192.168.1.40" value={ip} onChangeText={setIp} keyboardType="numbers-and-punctuation" hint="Leave blank to find it by MAC. Ask your IT to reserve this printer's IP for its MAC." />
            <Button
              title="Find printers on this network"
              kind="outline"
              onPress={async () => setFound(await anser.scan().catch(() => []))}
            />
            {found.map((f) => (
              <Card key={f.mac || f.ip} onPress={() => { setMac(f.mac); setIp(f.ip); }}>
                <Text style={{ fontWeight: "700" }}>{f.mac || "Unknown MAC"}</Text>
                <P muted small>{f.ip} · Serial {f.serial || "—"}</P>
              </Card>
            ))}
          </>
        )}
      </Section>

      <Section title="Where it is">
        <Choice value={siteId} onChange={(v) => { setSiteId(v); setLineId(null); }} options={(sites.data ?? []).map((s) => ({ value: s.id, label: s.name }))} />
        {site?.lines.length ? <Choice value={lineId} onChange={setLineId} options={site.lines.map((l) => ({ value: l.id, label: l.name }))} /> : null}
      </Section>

      {(printers.data ?? []).length ? (
        <Section title="Link to a registered printer">
          <Choice value={equipmentId} onChange={setEquipmentId} options={(printers.data ?? []).filter((p) => !p.consolePrinterId).map((p) => ({ value: p.id, label: `${p.model} · ${p.serial}` }))} />
          <P muted small>Links warranty, cartridges and reorder. On first connection we read the serial from the printer and check it matches.</P>
        </Section>
      ) : null}

      <ErrorNote error={save.error} />
      <Button title="Save printer" disabled={!name.trim() || !normalised} loading={save.isPending} onPress={() => save.mutate()} />
      <Text style={{ color: C.muted, fontSize: 12 }}>Only owners and managers can add printers. Everyone on your team will see it.</Text>
    </Screen>
  );
}
