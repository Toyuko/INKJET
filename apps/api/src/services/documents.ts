/** Warranty certificates, watermarked agent PDFs and QR sticker sheets (pdf-lib). */
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import QRCode from "qrcode";
import { APP_EXTENSION_WORDING, BRAND, CONTACT, WORDING } from "@ijp/shared";
import { env } from "../env";
import { s3 } from "../lib/storage";

const green = rgb(0x78 / 255, 0xbe / 255, 0x20 / 255);
const black = rgb(0.08, 0.08, 0.08);
const grey = rgb(0.4, 0.4, 0.4);

async function getObject(key: string): Promise<Buffer> {
  const r = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  return Buffer.from(await r.Body!.transformToByteArray());
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

const fmt = (d: Date) => d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

export async function warrantyCertificate(p: {
  business: string; model: string; serial: string; installDate: Date; startDate: Date; endDate: Date; years: number; months: number;
  kind: "standard" | "app_extension"; standardEndedOn?: Date | null; site?: string | null; registrationId: string;
}): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawRectangle({ x: 0, y: 741, width: 595.28, height: 100.89, color: black });
  page.drawText("INKJETPRINT", { x: 48, y: 790, size: 26, font: bold, color: rgb(1, 1, 1) });
  page.drawText("More Than Ink.", { x: 48, y: 768, size: 11, font: reg, color: green });
  page.drawText("WARRANTY CERTIFICATE", { x: 48, y: 690, size: 22, font: bold, color: black });
  page.drawRectangle({ x: 48, y: 676, width: 60, height: 4, color: green });
  const rows: [string, string][] = [
    ["Registered to", p.business],
    ["Printer", p.model],
    ["Serial number", p.serial],
    ["Installed", fmt(p.installDate)],
    ...(p.kind === "app_extension"
      ? ([
          ["Warranty", "12-month app registration extension"],
          ...(p.standardEndedOn ? ([["Original warranty ended", fmt(p.standardEndedOn)]] as [string, string][]) : []),
          ["Extension starts", fmt(p.startDate)],
        ] as [string, string][])
      : ([
          ["Warranty", `${p.years} years`],
          ["Warranty starts", fmt(p.startDate)],
        ] as [string, string][])),
    ["Warranty ends", fmt(p.endDate)],
    ...(p.site ? ([["Site", p.site]] as [string, string][]) : []),
    ["Certificate", p.registrationId.slice(0, 8).toUpperCase()],
  ];
  let y = 630;
  for (const [k, v] of rows) {
    page.drawText(k.toUpperCase(), { x: 48, y, size: 9, font: bold, color: grey });
    page.drawText(v, { x: 200, y, size: 13, font: reg, color: black });
    y -= 32;
  }
  const terms = [
    ...(p.kind === "app_extension" ? [APP_EXTENSION_WORDING.terms] : [WORDING.printerWarranty]),
    "Nothing in this certificate limits your rights under the Australian Consumer Law.",
    WORDING.cartridgeWarranty,
  ];
  y -= 10;
  for (const line of terms) {
    page.drawText(line, { x: 48, y, size: 9, font: reg, color: black, maxWidth: 500, lineHeight: 12 });
    y -= 30;
  }
  page.drawText(`${BRAND.legalName} · ABN ${BRAND.abn} · ${BRAND.address}`, { x: 48, y: 60, size: 8, font: reg, color: grey });
  page.drawText(`Support ${CONTACT.supportPhone} · ${CONTACT.salesEmail} · inkjetprint.com.au`, { x: 48, y: 46, size: 8, font: reg, color: grey });
  return Buffer.from(await pdf.save());
}

/** Agent and confidential PDFs: name, business and date on every page. Unbranded brochures are NEVER watermarked. */
export async function watermarkPdf(key: string, text: string): Promise<Buffer> {
  const pdf = await PDFDocument.load(await getObject(key), { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const page of pdf.getPages()) {
    const { width } = page.getSize();
    page.drawText(text, { x: 24, y: 14, size: 7, font, color: grey, opacity: 0.8 });
    page.drawText(text, { x: width / 2 - 150, y: 300, size: 18, font, color: grey, opacity: 0.12, rotate: degrees(35) });
  }
  return Buffer.from(await pdf.save());
}

/** A4 sheet of 24 QR stickers (3 × 8), one per printer. Scanning opens the printer page or claim. */
export async function qrSheet(items: { code: string; label: string; mac?: string | null }[], baseUrl: string): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cols = 3;
  const rowsPerPage = 8;
  const cw = 595.28 / cols;
  const ch = 841.89 / rowsPerPage;
  for (let i = 0; i < items.length; i++) {
    if (i % (cols * rowsPerPage) === 0) pdf.addPage([595.28, 841.89]);
    const page = pdf.getPages().at(-1)!;
    const it = items[i]!;
    const col = i % cols;
    const row = Math.floor((i % (cols * rowsPerPage)) / cols);
    const x = col * cw + 12;
    const y = 841.89 - (row + 1) * ch + 10;
    const png = await QRCode.toBuffer(`${baseUrl}/q/${it.code}`, { margin: 0, width: 240, errorCorrectionLevel: "M" });
    const img = await pdf.embedPng(png);
    page.drawImage(img, { x, y, width: ch - 24, height: ch - 24 });
    page.drawText("INKJETPRINT", { x: x + ch - 16, y: y + ch - 40, size: 9, font: bold, color: black });
    page.drawText(it.label.slice(0, 26), { x: x + ch - 16, y: y + ch - 54, size: 7, font, color: black });
    if (it.mac) page.drawText(`Wi-Fi ${it.mac}`, { x: x + ch - 16, y: y + ch - 66, size: 6.5, font, color: grey });
    page.drawText("Scan to reorder, get help,", { x: x + ch - 16, y: y + 22, size: 6.5, font, color: grey });
    page.drawText("register or connect", { x: x + ch - 16, y: y + 13, size: 6.5, font, color: grey });
  }
  return Buffer.from(await pdf.save());
}
