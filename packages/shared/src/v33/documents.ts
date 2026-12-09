/**
 * Tagged document library (brief 10.3, 10.5) and the IJP/EF separation guard (hard rule H4).
 * Access is enforced in the SQL WHERE clause before anything is retrieved — never by prompt. These helpers build the
 * allowed tag sets the API puts in that WHERE clause, and are shared with the Stage 2 retrieval.
 */

export const DOC_COMPANIES = ["IJP", "EF", "internal"] as const;
export type DocCompany = (typeof DOC_COMPANIES)[number];
export const DOC_AUDIENCES = ["public", "customer", "agent", "staff"] as const;
export type DocAudience = (typeof DOC_AUDIENCES)[number];
export const DOC_STATUSES = ["approved", "draft"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];
export const DOC_TYPES = ["manual", "brochure", "datasheet", "sds", "procedure", "training", "faq", "agreement", "onboarding", "price_list", "other"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type AccessLevel = "public" | "customer" | "seller" | "staff";

/** The documents each level may read (10.3). Public, customer and seller chats read only company = IJP (10.5). */
export function allowedDocTags(level: AccessLevel): { audiences: DocAudience[]; companies: DocCompany[] } {
  switch (level) {
    case "public":
      return { audiences: ["public"], companies: ["IJP"] };
    case "customer":
      return { audiences: ["public", "customer"], companies: ["IJP"] };
    case "seller":
      return { audiences: ["public", "customer", "agent"], companies: ["IJP"] };
    case "staff":
      return { audiences: ["public", "customer", "agent", "staff"], companies: ["IJP", "EF", "internal"] };
  }
}

export function canReadDoc(level: AccessLevel, doc: { audience: DocAudience; company: DocCompany; status: DocStatus }): boolean {
  if (doc.status !== "approved" && level !== "staff") return false;
  const a = allowedDocTags(level);
  return a.audiences.includes(doc.audience) && a.companies.includes(doc.company);
}

/** Only approved documents are indexed, and never price lists, costs or margins (10.5). */
export function isIndexable(doc: { status: DocStatus; docType: DocType; containsPrices: boolean }): boolean {
  return doc.status === "approved" && doc.docType !== "price_list" && !doc.containsPrices;
}

/** Map the v3.1 audience values already stored on documents to the v3.3 audience tag. */
export function v33AudienceFromLegacy(legacy: string): DocAudience {
  switch (legacy) {
    case "public":
      return "public";
    case "registered":
    case "approved":
    case "registered_model":
      return "customer";
    case "agents":
      return "agent";
    default:
      return "staff";
  }
}

// ---------------------------------------------------------------------------
// Bulk upload CSV (folder + CSV of tags)
// ---------------------------------------------------------------------------

export interface BulkTagRow {
  file: string;
  title: string;
  company: DocCompany;
  audience: DocAudience;
  model: string[];
  docType: DocType;
  status: DocStatus;
}

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/** Columns: file,title,company,audience,model,doc_type,status — model is "|"-separated. Returns rows and per-line errors. */
export function parseBulkTagCsv(text: string): { rows: BulkTagRow[]; errors: string[] } {
  const all = parseCsv(text.replace(/^﻿/, ""));
  const errors: string[] = [];
  const rows: BulkTagRow[] = [];
  if (!all.length) return { rows, errors: ["The CSV is empty."] };
  const head = all[0]!.map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  for (const need of ["file", "company", "audience", "doc_type", "status"]) if (col(need) < 0) errors.push(`Missing column "${need}".`);
  if (errors.length) return { rows, errors };
  all.slice(1).forEach((r, i) => {
    const line = i + 2;
    const get = (n: string) => (col(n) >= 0 ? (r[col(n)] ?? "").trim() : "");
    const company = get("company") as DocCompany;
    const audience = get("audience").toLowerCase() as DocAudience;
    const docType = get("doc_type").toLowerCase() as DocType;
    const status = (get("status").toLowerCase() || "draft") as DocStatus;
    const errs: string[] = [];
    if (!get("file")) errs.push("file is blank");
    if (!DOC_COMPANIES.includes(company)) errs.push(`company must be ${DOC_COMPANIES.join("/")}`);
    if (!DOC_AUDIENCES.includes(audience)) errs.push(`audience must be ${DOC_AUDIENCES.join("/")}`);
    if (!DOC_TYPES.includes(docType)) errs.push(`doc_type must be one of ${DOC_TYPES.join(", ")}`);
    if (!DOC_STATUSES.includes(status)) errs.push("status must be approved or draft");
    // H4: Ernest Fleming documents are staff-only.
    if (company === "EF" && audience !== "staff") errs.push("EF documents must have audience = staff (hard rule H4)");
    if (errs.length) errors.push(`Line ${line}: ${errs.join("; ")}.`);
    else rows.push({ file: get("file"), title: get("title") || get("file"), company, audience, model: get("model").split("|").map((m) => m.trim()).filter(Boolean), docType, status });
  });
  return { rows, errors };
}

// ---------------------------------------------------------------------------
// H4: customer-, seller- and public-facing text never mentions Ernest Fleming or its suppliers/fabricators.
// ---------------------------------------------------------------------------

/** Base terms. Supplier and fabricator names are added from the admin setting "ef_restricted_terms" (open question Q4). */
export const EF_RESTRICTED_TERMS = ["Ernest Fleming", "E. Fleming", "Flamingo System"];

export function mentionsRestrictedCompany(text: string, extraTerms: string[] = []): string | null {
  const hay = text.toLowerCase();
  for (const term of [...EF_RESTRICTED_TERMS, ...extraTerms]) {
    const t = term.trim().toLowerCase();
    if (t && hay.includes(t)) return term;
  }
  return null;
}
