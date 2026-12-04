/**
 * Cartridge Handling and Care Guide (Rev Nov 2026).
 * Shared so mobile (offline at the line) and web account can show the same wording.
 * Never states a warranty period for cartridges. No Google review / "5-star" asks.
 */
export const CARE_GUIDE = {
  title: "Cartridge Handling and Care Guide",
  revision: "Rev Nov 2026",
  appliesTo: "All ANSER thermal inkjet printers (U2 Smart, U2 PRO-S, X1, SPH and all other models) and all ANSER ink cartridges — ½\" and 1\", water-based and solvent-based, single cartridge and bulk ink.",
  earth: "The earth cable in the printer box must be connected before the first print and stay connected. Without it, static from the line can damage the cartridge chip and printhead and cause errors.",
  goldenRules: [
    { title: "Always cap it", body: "Clip the cap on whenever the cartridge is out of the printer, at the end of every shift, and if the line stops for more than 5–10 minutes. Uncapped cartridges dry out." },
    { title: "Never drop or shake", body: "One drop can permanently damage the printhead. Hold the cartridge by its body — never by the printhead or the contacts." },
    { title: "Protect the printhead", body: "Product, guides and conveyor parts must never touch the printhead. Impact damage can't be repaired." },
    { title: "ANSER wiper cloth only", body: "No alcohol on any cartridge. No solvent, water, tissue, paper towel or rags on the front face. Only ANSER wiper cloths supplied by INKJETPRINT." },
  ],
  shift: {
    start: ["Check the earth cable is connected.", "Take the cartridge out of its cap clip. Keep the clip clean and handy.", "Wipe the front face once, gently, with an ANSER wiper cloth.", "Check the contacts are clean and dry — don't touch them.", "Insert the cartridge straight and firmly until it locks. Never force it.", "Print Message 1 and check it's sharp and complete."],
    during: ["Keep the printhead close to the product, with product running straight and steady.", "Check the code at start-up, after breaks and at every product change.", "Line stopped over 5–10 minutes? Remove the cartridge and cap it.", "Lines missing or fading? Wipe and test now.", "Bulk ink: keep cartridge and ink bag level. Never disconnect the tube."],
    end: ["Remove the cartridge from the printer.", "Wipe the front face with an ANSER wiper cloth.", "Clip the cap on straight away.", "Store it capped, cool and dry, out of the sun.", "Keep a spare cartridge on site at all times."],
  },
  printTest: [
    { title: "Print Message 1 — the serial number", body: "Message 1 prints across the full printhead height (12.7 mm on ½\", 25.4 mm on 1\"), so every nozzle fires. Print it on a clean, flat piece of your packaging at normal line speed and take a photo — we'll ask for it." },
    { title: "Test the left and right nozzle rows", body: "Settings › System Settings › Print Head › Nozzle Selection. Switch LEFT ↔ RIGHT (or test both if on AUTO) and print Message 1 again. Fault on one row only: wipe and retest; run on the good row and call us. Fault on both rows: work through the fault guide." },
    { title: "Leave Nozzle Selection on AUTO", body: "AUTO spreads the wear across both rows so you get the full life out of every cartridge." },
    { title: "Move the print position every few days", body: "Short or single-line codes: move the text up or down in the message editor every few days so different nozzles do the work — even with AUTO on." },
  ],
  faults: [
    { name: "Missing lines", covered: true, see: "One or more thin white lines through the print — dried ink on the front face.", fix: "Wipe the front face with an ANSER wiper cloth and print Message 1 again. Run the left/right row test if a line remains." },
    { name: "Damaged printhead", covered: false, see: "Lines that won't clear after cleaning, visible damage — dropped, or hit by product, guides or tools.", fix: "Can't be repaired. Fit your spare and report it the same day." },
    { name: "Poor contact", covered: true, see: "Blocks or bands missing, random gaps — dirt or ink on the contacts or pins.", fix: "Wipe the cartridge contacts and printer pins with a dry ANSER wiper cloth, then reseat straight and firmly." },
    { name: "Damaged contacts", covered: false, see: "Contacts blocked or a pad/pin damaged — excessive force or inserted the wrong way.", fix: "Stop using it, don't force it back in. Report it the same day with photos." },
    { name: "Air bubbles", covered: true, see: "Patchy, broken or hollow characters. Shaking makes it worse.", fix: "Minor: wipe the front face and retest. Severe: call us — we may ask you to prime it." },
    { name: "Faint or fading print", covered: true, see: "Print gets lighter — drying out from being left uncapped, or low on ink.", fix: "Wipe and check the ink level. Replace if low. Dried-out cartridges are not covered — always cap them." },
    { name: "Fuzzy or spread print", covered: true, see: "Blurred or doubled — printhead too far from the product, or product bouncing.", fix: "Bring the printhead back to its set-up distance and check the product guides." },
  ],
  cleaning: ["Lay a fresh ANSER wiper cloth on a soft, clean surface.", "Remove the cartridge from its cap clip.", "Hold it firmly, printhead facing down.", "Draw it slowly upward across the cloth 2–3 times. Light pressure only.", "Check for ink residue, fibres or damage.", "Clip the cap back on, or put it straight into the printer."],
  noAlcohol: "Never clean the front face with alcohol (including isopropyl), solvent, water, cleaning fluid, tissues, paper towel, rags or gloves. Use only ANSER wiper cloths supplied by INKJETPRINT.",
  voids: ["Dropped, shaken or knocked", "Printhead hit by product, guides or tools", "Cleaned with anything other than an ANSER wiper cloth", "Left uncapped, out of its clip or idle in the printer, and dried out", "Forced in, inserted the wrong way, or contacts damaged", "Label removed or damaged"],
  warrantyLine: "Cartridges that are mishandled, damaged, dropped or dried out (left unclipped) are out of warranty immediately.",
  returns: [
    "Report it the same day — not a week later. We book every claim with ANSER's RMA process as soon as it's reported.",
    "Send us: printer model and serial (Message 1 prints it), cartridge serial label photo, Message 1 test print photo, error code or light photo, what happened and when.",
    "We troubleshoot it with you. No spare on site? We'll usually issue a replacement straight away. It may be chargeable, and is charged if the cartridge was misused or mishandled.",
    "Send it back only once we approve the return. Cap it, seal it in a zip-lock bag, pack it in a padded box. Address: Attn: INKJETPRINT – Cartridge Returns, 7/27 Mars Road, Lane Cove West NSW 2066. Mark company, sender and cartridge serial number.",
  ],
  contactLine: "Questions? Call INKJETPRINT on 0402 028 140.",
} as const;
