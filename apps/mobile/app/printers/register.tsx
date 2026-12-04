/**
 * Register a printer — v3 decision 50.
 *  - Serial number typed in AND a photo of the serial label, every time (QR tag optional, it just finds the record).
 *  - SPH and NexGen (X1, X1 Lite, A1): 7-year warranty.
 *  - Older ANSER printer already out of warranty (e.g. U2 series): 12 months' extra warranty from the day we approve it,
 *    once per printer — needs a photo of a test print so we can see it's working today.
 * The server decides; this screen shows its preview before the customer submits.
 * Claim squat / pre-approval binding is owned by Agent 01 — this UI only submits to existing APIs.
 */
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { APP_EXTENSION_WORDING, WORDING } from "@ijp/shared";
import { api, authClient, queryClient } from "@/lib/api";
import { takePhoto } from "@/lib/upload";
import { C } from "@/lib/theme";
import { Button, Card, Choice, Empty, ErrorNote, Field, P, Row, Screen, Section } from "@/components/ui";

type Shot = { key: string; uri?: string };

function PhotoSlot({ title, hint, required, shot, onShot }: { title: string; hint: string; required?: boolean; shot: Shot | null; onShot: (s: Shot) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Card accent={shot ? C.green : required ? C.amber : undefined}>
      <Text style={{ fontWeight: "700" }}>{title}{required ? " (required)" : ""}</Text>
      <P muted small>{hint}</P>
      <Row>
        <Button
          title={shot ? "Retake" : "Take photo"}
          kind={shot ? "outline" : "primary"}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const k = await takePhoto("registration");
              if (k) onShot({ key: k });
            } catch (e) {
              Alert.alert("Photo didn't upload", (e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
        {shot ? <Text style={{ color: C.green, fontWeight: "700", alignSelf: "center" }}>Uploaded</Text> : null}
      </Row>
    </Card>
  );
}

export default function Register() {
  const session = authClient.useSession();
  const params = useLocalSearchParams<{ qrCode?: string; serialHint?: string; model?: string }>();
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites(), enabled: Boolean(session.data) });
  const printers = useQuery({ queryKey: ["products", "anser-coders"], queryFn: () => api.catalogue.products({ category: "anser-coders" }), enabled: Boolean(session.data) });
  const [productId, setProductId] = useState<string | null>(null);
  const [serial, setSerial] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [installDate, setInstallDate] = useState(new Date().toISOString().slice(0, 10));
  const [siteId, setSiteId] = useState<string | null>(null);
  const [lineId, setLineId] = useState<string | null>(null);
  const [serialPhoto, setSerialPhoto] = useState<Shot | null>(null);
  const [testPrint, setTestPrint] = useState<Shot | null>(null);
  const [installed, setInstalled] = useState<Shot | null>(null);

  const [debounced, setDebounced] = useState({ serial, productId, installDate, invoiceNo });
  useEffect(() => {
    const t = setTimeout(() => setDebounced({ serial, productId, installDate, invoiceNo }), 500);
    return () => clearTimeout(t);
  }, [serial, productId, installDate, invoiceNo]);
  const ready = Boolean(session.data) && (Boolean(params.qrCode) || Boolean(debounced.productId)) && debounced.serial.trim().length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(debounced.installDate);
  const preview = useQuery({
    queryKey: ["warranty-preview", params.qrCode, debounced],
    queryFn: () => api.printers.warrantyPreview({ qrCode: params.qrCode, serial: debounced.serial.trim(), productId: debounced.productId ?? undefined, invoiceNo: debounced.invoiceNo || undefined, installDate: debounced.installDate }),
    enabled: ready,
    retry: 0,
  });
  const needsTestPrint = preview.data?.kind === "app_extension";

  const reg = useMutation({
    mutationFn: () =>
      api.printers.register({
        qrCode: params.qrCode, serial: serial.trim(), invoiceNo: invoiceNo || undefined, productId: productId ?? undefined, siteId: siteId ?? undefined, lineId: lineId ?? undefined,
        installDate, serialPhotoKey: serialPhoto!.key, testPrintPhotoKey: testPrint?.key, photoKeys: installed ? [installed.key] : [],
      }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ["printers"] });
      const ext = r.warranty.kind === "app_extension";
      Alert.alert(
        r.registration === "approved" ? "Warranty activated" : ext ? "Thanks — we'll check it" : "Registration received",
        r.registration === "approved"
          ? "Your warranty certificate is ready on the printer page."
          : ext
            ? "We'll check the serial and test print, then add 12 months' warranty from the day we approve it."
            : "We'll check the serial number and send your warranty certificate. Pending registrations stay with staff until approved.",
      );
      router.replace(`/printers/${r.equipmentId}`);
    },
  });

  if (!session.data) {
    return (
      <Screen>
        <Empty
          title="Sign in to register a printer"
          body="You'll need the serial on the label and a clear photo of it. QR tag is optional — it just finds the record."
          action={<Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} />}
        />
      </Screen>
    );
  }

  const site = sites.data?.find((s) => s.id === siteId);
  const blocked = preview.data?.kind === "not_yours" || preview.data?.kind === "expired";
  const canSubmit = !blocked && serial.trim().length >= 3 && Boolean(serialPhoto) && (!needsTestPrint || Boolean(testPrint)) && (Boolean(params.qrCode) || Boolean(productId));

  return (
    <Screen>
      <Card>
        <Text style={{ fontWeight: "700" }}>What you need</Text>
        <P muted small>1. Serial number from the printer label (typed in).</P>
        <P muted small>2. Photo of that serial label — close up, whole label in frame.</P>
        <P muted small>3. Optional: QR tag scan to find a preloaded record. Staff still approve registrations as needed.</P>
      </Card>

      {params.qrCode ? (
        <Card accent={C.green}>
          <Text style={{ fontWeight: "700" }}>QR tag scanned{params.model ? ` — ${params.model}` : ""}</Text>
          <P muted small>Now type the serial number from the label{params.serialHint ? ` (it ends in ${params.serialHint.replace("…", "")})` : ""} and take a photo of it.</P>
        </Card>
      ) : (
        <>
          <Button title="Scan the QR tag instead" kind="outline" onPress={() => router.push({ pathname: "/scan", params: { mode: "qr" } })} />
          <Section title="Model">
            <Choice value={productId} onChange={setProductId} options={(printers.data ?? []).filter((p) => p.registerable).map((p) => ({ value: p.id, label: p.name.replace("ANSER ", "") }))} />
            {!printers.isLoading && !(printers.data ?? []).filter((p) => p.registerable).length ? <P muted small>Couldn't load registerable models. Check your connection or scan a QR tag.</P> : null}
          </Section>
        </>
      )}

      <Field label="Serial number" value={serial} onChangeText={setSerial} hint="On the label on the printer. On an SPH, Message 1 prints it too." autoCapitalize="characters" autoCorrect={false} />
      {!params.qrCode && <Field label="Invoice number (if you have it)" value={invoiceNo} onChangeText={setInvoiceNo} placeholder="INV-…" />}
      <Field label="Install date" value={installDate} onChangeText={setInstallDate} placeholder="YYYY-MM-DD" hint="Roughly is fine for an older printer." />

      {preview.isFetching ? <P muted small>Checking warranty…</P> : null}
      {preview.data ? (
        <Card accent={preview.data.kind === "standard" ? C.green : preview.data.kind === "app_extension" ? C.amber : C.alarm}>
          <Text style={{ fontWeight: "700" }}>
            {preview.data.kind === "standard" ? "Warranty" : preview.data.kind === "app_extension" ? "Out of warranty — 12 months extra" : preview.data.kind === "needs_review" ? "We'll check this one" : "Can't register"}
          </Text>
          <P small>{preview.data.label}</P>
          {needsTestPrint ? <P muted small>{APP_EXTENSION_WORDING.terms}</P> : null}
          {preview.data.kind === "needs_review" ? <P muted small>We'll confirm the serial before the warranty certificate is issued.</P> : null}
        </Card>
      ) : null}
      <ErrorNote error={preview.error} />

      <Section title="Photos">
        <PhotoSlot title="Serial number label" hint="Close up, in focus, the whole label in frame." required shot={serialPhoto} onShot={setSerialPhoto} />
        {needsTestPrint ? <PhotoSlot title="Test print" hint={APP_EXTENSION_WORDING.needsTestPrint} required shot={testPrint} onShot={setTestPrint} /> : null}
        <PhotoSlot title="Installed printer" hint="Optional — helps us with support later." shot={installed} onShot={setInstalled} />
      </Section>

      <Section title="Where">
        <Choice value={siteId} onChange={setSiteId} options={(sites.data ?? []).map((s) => ({ value: s.id, label: s.name }))} />
        {site?.lines.length ? <Choice value={lineId} onChange={setLineId} options={site.lines.map((l) => ({ value: l.id, label: l.name }))} /> : null}
        {!(sites.data ?? []).length ? <P muted small>No sites yet — you can still register; add a site later in Account.</P> : null}
      </Section>

      <View style={{ gap: 6 }}>
        <P muted small>{WORDING.printerWarranty}</P>
        <P muted small>{WORDING.printerWarrantyExtension}</P>
        <P muted small>{WORDING.cartridgeWarranty}</P>
      </View>
      <ErrorNote error={reg.error} />
      <Button title="Register printer" disabled={!canSubmit} loading={reg.isPending} onPress={() => reg.mutate()} />
    </Screen>
  );
}
