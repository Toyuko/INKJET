/** Generated from the build workbook "Error Codes" tab (Cartridge Care Guide, Rev Nov 2026). Do not edit by hand. */
export interface ErrorCodeEntry { printer: "U2" | "SPH"; code: string; match: "exact" | "pattern" | "status" | "error"; action: string; meaning: string; todo: string }

export const ERROR_CODES: ErrorCodeEntry[] = [
 {
  "printer": "U2",
  "code": "0x0001",
  "match": "exact",
  "action": "ON SITE",
  "meaning": "DISC read abnormal — the chip can't be read.",
  "todo": "Clean the pins and contacts and refit. Call us if it persists."
 },
 {
  "printer": "U2",
  "code": "0x0002",
  "match": "exact",
  "action": "CALL US",
  "meaning": "Chip type not recognised.",
  "todo": "Call us."
 },
 {
  "printer": "U2",
  "code": "0x0003",
  "match": "exact",
  "action": "ON SITE",
  "meaning": "Cartridge not ready, or chip data empty.",
  "todo": "Check the cartridge is seated and the pins are clean. Call us if it persists."
 },
 {
  "printer": "U2",
  "code": "0x00A2",
  "match": "exact",
  "action": "CALL US",
  "meaning": "DISC 2.0 locked — only DISC 2.5 is supported.",
  "todo": "Call us. DISC 2.0 support ended 31 Dec 2023."
 },
 {
  "printer": "U2",
  "code": "0x00F2",
  "match": "exact",
  "action": "ON SITE",
  "meaning": "Ink type not supported by this printer.",
  "todo": "Upgrade the printer software to support the ink."
 },
 {
  "printer": "U2",
  "code": "0x4000",
  "match": "exact",
  "action": "CALL US",
  "meaning": "Dot count exceeded — ink used up.",
  "todo": "Fit a new cartridge. Still has ink? Call us — it may need a new chip."
 },
 {
  "printer": "U2",
  "code": "0x40B2",
  "match": "exact",
  "action": "CALL US",
  "meaning": "Cartridge life ended, or empty chip re-used.",
  "todo": "If the cartridge is still full, call us."
 },
 {
  "printer": "U2",
  "code": "0x40E2",
  "match": "exact",
  "action": "CALL US",
  "meaning": "DISC module or cartridge chip failed.",
  "todo": "Call us — the chip needs replacing."
 },
 {
  "printer": "U2",
  "code": "0x8***",
  "match": "pattern",
  "action": "ON SITE",
  "meaning": "Printer clock (RTC) time is wrong.",
  "todo": "Set the correct date and time on the printer."
 },
 {
  "printer": "U2",
  "code": "0x**42",
  "match": "pattern",
  "action": "CALL US",
  "meaning": "DISC version abnormal.",
  "todo": "Call us — the chip needs replacing."
 },
 {
  "printer": "U2",
  "code": "0x**62",
  "match": "pattern",
  "action": "CALL US",
  "meaning": "Printer EDC code is set to 999-999.",
  "todo": "Call us — the EDC code needs changing."
 },
 {
  "printer": "U2",
  "code": "0x**82",
  "match": "pattern",
  "action": "CALL US",
  "meaning": "EDC mismatch and DISC abnormal.",
  "todo": "Call us — the chip needs replacing."
 },
 {
  "printer": "U2",
  "code": "0x**8*",
  "match": "pattern",
  "action": "ON SITE",
  "meaning": "EDC mismatch.",
  "todo": "Check the printer and cartridge EDC codes match. Not sure where to look? Call us."
 },
 {
  "printer": "U2",
  "code": "0x**92",
  "match": "pattern",
  "action": "NEW CHIP",
  "meaning": "DISC chip version outdated.",
  "todo": "The cartridge chip needs replacing — call us."
 },
 {
  "printer": "U2",
  "code": "0x**B2",
  "match": "pattern",
  "action": "CALL US",
  "meaning": "Ink not used up, but the chip is past its run-out date.",
  "todo": "If the cartridge is still full, call us."
 },
 {
  "printer": "U2",
  "code": "0x**E2",
  "match": "pattern",
  "action": "CALL US",
  "meaning": "Chip rejected — fails one of the 8 checks (country/area code, security code, unique number, ink type, capacity, colour, programming date).",
  "todo": "Call us. It can't be fixed on site."
 },
 {
  "printer": "U2",
  "code": "0x**F3",
  "match": "pattern",
  "action": "NEW CHIP",
  "meaning": "Ink not ready — the FPGA couldn't read the DISC.",
  "todo": "The cartridge chip needs replacing — call us."
 },
 {
  "printer": "SPH",
  "code": "Grey",
  "match": "status",
  "action": "—",
  "meaning": "IDLE — not printing, or printing has stopped.",
  "todo": "Start printing when you're ready."
 },
 {
  "printer": "SPH",
  "code": "Green",
  "match": "status",
  "action": "—",
  "meaning": "PRINTING — printing has started.",
  "todo": "Normal running. Check the code at start-up and every product change."
 },
 {
  "printer": "SPH",
  "code": "Yellow (+ green light, 3 s beep)",
  "match": "status",
  "action": "—",
  "meaning": "INK LOW.",
  "todo": "Get your spare ready."
 },
 {
  "printer": "SPH",
  "code": "Red (yellow + red light)",
  "match": "status",
  "action": "—",
  "meaning": "INK EMPTY — all available ink dots printed.",
  "todo": "Fit a cartridge with enough ink to print."
 },
 {
  "printer": "SPH",
  "code": "Red — 1 Can't read DISC",
  "match": "error",
  "action": "ON SITE",
  "meaning": "Chip can't be read.",
  "todo": "Switch off, wipe cartridge contacts and printer pins with a dry ANSER wiper cloth, refit."
 },
 {
  "printer": "SPH",
  "code": "Red — 2 EDC error",
  "match": "error",
  "action": "CALL US",
  "meaning": "EDC code check failed.",
  "todo": "Call us."
 },
 {
  "printer": "SPH",
  "code": "Red — 3 Can't recognise DISC",
  "match": "error",
  "action": "ON SITE",
  "meaning": "Chip not recognised.",
  "todo": "Clean the contacts and pins and refit. Call us if it stays red."
 },
 {
  "printer": "SPH",
  "code": "Red — 4 No legal DISC",
  "match": "error",
  "action": "CALL US",
  "meaning": "Chip isn't accepted as a valid ANSER chip.",
  "todo": "Use only ANSER cartridges supplied by INKJETPRINT — call us."
 },
 {
  "printer": "SPH",
  "code": "Red — 5 Ink type not supported",
  "match": "error",
  "action": "CALL US",
  "meaning": "This SPH's software doesn't support the ink.",
  "todo": "Call us — it may need a software update."
 },
 {
  "printer": "SPH",
  "code": "Red — 6 Cartridge latch not closed",
  "match": "error",
  "action": "ON SITE",
  "meaning": "Latch open.",
  "todo": "Close the cartridge latch fully until it locks. Never force it."
 },
 {
  "printer": "SPH",
  "code": "Red — 7 Printhead disconnected",
  "match": "error",
  "action": "ON SITE",
  "meaning": "Printhead cable.",
  "todo": "Switch off, check the printhead cable is plugged in firmly, switch on. Call us if it stays red."
 },
 {
  "printer": "SPH",
  "code": "Red — 8 Wiping reminder time up",
  "match": "error",
  "action": "ON SITE",
  "meaning": "Time to clean.",
  "todo": "Wipe the front face with an ANSER wiper cloth. No alcohol."
 }
];
