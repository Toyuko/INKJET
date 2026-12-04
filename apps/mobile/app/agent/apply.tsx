/**
 * Agent application + online agreement (plan 14.1). Available after signing up as an agent,
 * including while the business is still awaiting staff approval.
 */
import { useMemo, useState } from "react";
import { Alert, Text } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, Loading, P, Screen, Section } from "@/components/ui";

const INDUSTRIES = ["Food & beverage", "Packaging", "Pharma / medical", "Industrial / parts", "Other"];
const REGIONS = ["NSW", "VIC", "QLD", "SA", "WA", "TAS", "NT", "ACT", "NZ"];
const DECLARATIONS = [
  "I will not publish INKJETPRINT prices",
  "I will disclose commission where I act for a customer",
  "Bank details go into Xero, not this app",
] as const;

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

export default function AgentApply() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  const agreement = useQuery({ queryKey: ["agent-agreement"], queryFn: () => api.agents.agreement() });
  const status = useQuery({ queryKey: ["agent-status"], queryFn: () => api.agents.status() });

  const [businessType, setBusinessType] = useState("Equipment supplier / integrator");
  const [industries, setIndustries] = useState<string[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [sells, setSells] = useState("");
  const [codingBrands, setCodingBrands] = useState("");
  const [expectedPrinterSales, setExpected] = useState("");
  const [workMode, setWorkMode] = useState<"refer_only" | "buy_and_resell">("refer_only");
  const [website, setWebsite] = useState("");
  const [referees, setReferees] = useState("");
  const [gstRegistered, setGst] = useState(true);
  const [decls, setDecls] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [accepted, setAccepted] = useState(false);

  const ready = useMemo(
    () =>
      Boolean(
        businessType &&
          industries.length &&
          regions.length &&
          sells.trim().length > 2 &&
          decls.length >= 3 &&
          (name.trim() || me.data?.user.name)?.length &&
          position.trim().length > 0 &&
          accepted &&
          agreement.data,
      ),
    [businessType, industries, regions, sells, decls, name, me.data?.user.name, position, accepted, agreement.data],
  );

  const send = useMutation({
    mutationFn: () =>
      api.agents.apply({
        answers: {
          businessType,
          industries,
          regions,
          sells: sells.trim(),
          codingBrands: codingBrands.trim() || undefined,
          expectedPrinterSales: expectedPrinterSales.trim() || undefined,
          workMode,
          website: website.trim() || undefined,
          referees: referees.trim() || undefined,
          gstRegistered,
          declarations: decls,
        },
        agreement: {
          version: agreement.data!.version,
          name: (name.trim() || me.data?.user.name || "").trim(),
          position: position.trim(),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["agent-status"] });
      void queryClient.invalidateQueries({ queryKey: ["agent-dash"] });
      Alert.alert("Application sent", "We'll review it personally and email you when you're approved.");
      router.replace("/(tabs)/account");
    },
  });

  if (!agreement.data || status.isLoading || me.isLoading) return <Loading />;

  if (status.data?.profile?.status === "approved") {
    return (
      <Screen>
        <Card accent={C.green}>
          <Text style={{ fontWeight: "800" }}>You're an approved agent</Text>
          <P small>Open the agent portal to share your link, register leads and use the website kit.</P>
          <Button title="Open agent portal" onPress={() => router.replace("/agent")} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Agent application</Text>
      <P muted small>Same questions as the printable form. Bank details are collected in Xero later — never in this app.</P>

      {status.data?.profile?.status === "pending" ? (
        <Card accent={C.green}>
          <Text style={{ fontWeight: "800" }}>Application pending</Text>
          <P small>We've got your answers. You can update and resubmit below if anything changed.</P>
        </Card>
      ) : null}

      {status.data?.profile?.status === "declined" ? (
        <Card accent={C.alarm}>
          <Text style={{ fontWeight: "800" }}>Previous application declined</Text>
          <P small>Update your answers and resubmit, or call 0402 028 140.</P>
        </Card>
      ) : null}

      <Section title="About your business">
        <Field label="What kind of business are you?" value={businessType} onChangeText={setBusinessType} />
        <P small>Industries you cover</P>
        <Choice value={null} onChange={(v) => setIndustries(toggle(industries, v))} options={INDUSTRIES.map((x) => ({ value: x, label: industries.includes(x) ? `✓ ${x}` : x }))} />
        <P small>Regions</P>
        <Choice value={null} onChange={(v) => setRegions(toggle(regions, v))} options={REGIONS.map((x) => ({ value: x, label: regions.includes(x) ? `✓ ${x}` : x }))} />
        <Field label="What do you sell today?" value={sells} onChangeText={setSells} multiline />
        <Field label="Coding brands you already sell (optional)" value={codingBrands} onChangeText={setCodingBrands} />
        <Field label="Expected printer / machine sales per year (optional)" value={expectedPrinterSales} onChangeText={setExpected} />
        <Choice
          value={workMode}
          onChange={setWorkMode}
          options={[
            { value: "refer_only", label: "Refer only (commission)" },
            { value: "buy_and_resell", label: "Buy and resell (distributor)" },
          ]}
        />
        <Choice
          value={gstRegistered ? "y" : "n"}
          onChange={(v) => setGst(v === "y")}
          options={[
            { value: "y", label: "GST registered" },
            { value: "n", label: "Not GST registered" },
          ]}
        />
        <Field label="Website (optional)" value={website} onChangeText={setWebsite} autoCapitalize="none" />
        <Field label="Referees (optional)" value={referees} onChangeText={setReferees} multiline />
      </Section>

      <Section title="Declarations">
        <Choice
          value={null}
          onChange={(v) => setDecls(toggle(decls, v))}
          options={DECLARATIONS.map((x) => ({ value: x, label: decls.includes(x) ? `✓ ${x}` : x }))}
        />
      </Section>

      <Section title={`Agreement (${agreement.data.version})`}>
        <Card>
          <Text selectable style={{ fontSize: 13, lineHeight: 18 }}>{agreement.data.text}</Text>
        </Card>
        <Choice
          value={accepted ? "y" : null}
          onChange={() => setAccepted(!accepted)}
          options={[{ value: "y", label: "I have read and accept this agreement" }]}
        />
        <Field label="Full name" value={name || me.data?.user.name || ""} onChangeText={setName} />
        <Field label="Position" value={position} onChangeText={setPosition} placeholder="Director / Owner" />
      </Section>

      <ErrorNote error={send.error} />
      <Button title={status.data?.profile ? "Resubmit application" : "Submit application"} disabled={!ready} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
