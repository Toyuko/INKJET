/** Error code lookup — offline: U2 codes with * patterns (0x12B2 → 0x**B2) and SPH status lights. */
import { useMemo, useState } from "react";
import { Linking, Text } from "react-native";
import { CONTACT, lookupU2Code, sphLights } from "@ijp/shared";
import { C } from "@/lib/theme";
import { Button, Card, Choice, Field, P, Pill, Row, Screen, Section } from "@/components/ui";

const ACTION_COLOUR: Record<string, string> = { "ON SITE": C.green, "CALL US": C.alarm, "NEW CHIP": C.amber };

export default function ErrorLookup() {
  const [printer, setPrinter] = useState<"U2" | "SPH">("U2");
  const [code, setCode] = useState("");
  const hit = useMemo(() => (code.trim().length >= 3 ? lookupU2Code(code) : null), [code]);
  return (
    <Screen>
      <Choice value={printer} onChange={setPrinter} options={[{ value: "U2", label: "U2 series (code on screen)" }, { value: "SPH", label: "SPH status light" }]} />
      {printer === "U2" ? (
        <>
          <Field label="Code on the screen" placeholder="0x40B2" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} hint="Codes show as 0x and four characters. We match the exact code first, then the closest pattern." />
          {hit ? (
            <Card accent={ACTION_COLOUR[hit.action] ?? C.dark}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800", fontSize: 18 }}>{hit.code}</Text>
                <Pill label={hit.action} colour={ACTION_COLOUR[hit.action] ?? C.dark} />
              </Row>
              <P>{hit.meaning}</P>
              <Text style={{ fontWeight: "700" }}>{hit.todo}</Text>
            </Card>
          ) : code.trim().length >= 3 ? (
            <Card><P>We don't have that code. Send us a photo of the screen and we'll help.</P></Card>
          ) : null}
          <P muted small>Before you replace anything: check the earth cable, switch off, wipe the printer's contact pins and the cartridge contacts with a dry ANSER wiper cloth, refit and switch on. A poor contact shows the same codes as a failed chip.</P>
        </>
      ) : (
        <Section title="SPH status lights">
          {sphLights().map((l) => (
            <Card key={l.code} accent={l.match === "error" ? C.alarm : l.code.startsWith("Green") ? C.green : C.dark}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800" }}>{l.code}</Text>
                {l.action !== "—" ? <Pill label={l.action} colour={ACTION_COLOUR[l.action] ?? C.dark} /> : null}
              </Row>
              <P>{l.meaning}</P>
              <P muted>{l.todo}</P>
            </Card>
          ))}
        </Section>
      )}
      <Button title={`Call ${CONTACT.supportPhone}`} kind="dark" onPress={() => Linking.openURL(`tel:${CONTACT.supportPhoneIntl}`)} />
    </Screen>
  );
}
