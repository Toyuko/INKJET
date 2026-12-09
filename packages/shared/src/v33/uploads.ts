/**
 * Upload queue (brief section 9, hard rule H7).
 * Stage 1B: automatic checks (file type and size, duplicates, post link opens).
 * Stage 2: the AI pre-check writes ai_result / confidence / flags; this module decides what the AI may do with them.
 */
import type { V33Settings } from "./settings";

export const UPLOAD_TYPES = ["video", "photo", "post_link"] as const;
export type UploadType = (typeof UPLOAD_TYPES)[number];

/** What the upload is for. Anything other than a points-only reward is always reviewed by a person (H7). */
export const UPLOAD_PURPOSES = ["video_reward", "printer_registration", "seller_milestone", "edc", "demo_kit", "commission", "listing", "takedown_proof", "other"] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

export const UPLOAD_PLATFORMS = ["website", "facebook", "instagram", "tiktok", "youtube", "linkedin"] as const;
export type UploadPlatform = (typeof UPLOAD_PLATFORMS)[number];

export interface AutoCheckInput {
  type: UploadType;
  mime?: string | null;
  sizeBytes?: number | null;
  sha256?: string | null;
  link?: string | null;
  /** Hashes / links of earlier uploads from anyone. */
  knownHashes: Set<string>;
  knownLinks: Set<string>;
  /** Result of the server-side HEAD/GET check, null when not checked. */
  linkStatus?: number | null;
}

export interface AutoCheckResult {
  passed: boolean;
  problems: string[];
}

export function normaliseLink(link: string): string {
  try {
    const u = new URL(link.trim());
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^utm_|^fbclid$|^igshid$|^si$/i.test(k)) u.searchParams.delete(k);
    return `${u.protocol}//${u.host.toLowerCase().replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}${u.search}`;
  } catch {
    return link.trim();
  }
}

/**
 * SSRF guard for the "post link opens" check: the server only ever sends a HEAD/GET to a public https hostname.
 * No IP literals, no localhost / internal names, no credentials, default port only.
 */
export function isSafePublicUrl(link: string): boolean {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || /^[\d.]+$/.test(h) || /^0x/i.test(h) || h.startsWith("[") || h.includes(":")) return false;
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|test|invalid|example)$/.test(h)) return false;
  return true;
}

export function platformForLink(link: string): UploadPlatform | null {
  const h = (() => {
    try {
      return new URL(link).host.toLowerCase();
    } catch {
      return "";
    }
  })();
  if (/facebook\.com|fb\.watch/.test(h)) return "facebook";
  if (/instagram\.com/.test(h)) return "instagram";
  if (/tiktok\.com/.test(h)) return "tiktok";
  if (/youtube\.com|youtu\.be/.test(h)) return "youtube";
  if (/linkedin\.com/.test(h)) return "linkedin";
  return h ? "website" : null;
}

export function autoCheckUpload(i: AutoCheckInput, s: V33Settings): AutoCheckResult {
  const problems: string[] = [];
  if (i.type === "post_link") {
    if (!i.link || !/^https:\/\//i.test(i.link.trim())) problems.push("The link must start with https://");
    else {
      if (i.knownLinks.has(normaliseLink(i.link))) problems.push("This link has been submitted before.");
      if (i.linkStatus != null && (i.linkStatus < 200 || i.linkStatus >= 400)) problems.push(`The link didn't open (status ${i.linkStatus}).`);
    }
  } else {
    if (!i.mime || !s.uploadAllowedMime.includes(i.mime)) problems.push("That file type isn't supported. Use MP4, MOV, JPG, PNG, HEIC or WebP.");
    if (i.type === "video" && i.mime && !i.mime.startsWith("video/")) problems.push("Choose a video file.");
    if (i.type === "photo" && i.mime && !i.mime.startsWith("image/")) problems.push("Choose a photo.");
    if (!i.sizeBytes || i.sizeBytes <= 0) problems.push("The file is empty.");
    else if (i.sizeBytes > s.uploadMaxBytes) problems.push(`The file is over ${Math.round(s.uploadMaxBytes / 1024 / 1024)} MB.`);
    if (i.sha256 && i.knownHashes.has(i.sha256)) problems.push("This file has been uploaded before.");
  }
  return { passed: problems.length === 0, problems };
}

export interface AiPreCheck {
  result: "clear" | "flagged";
  confidence: number; // 0–1
  flags: string[]; // prices_shown, competitor_brand, negative_content, unsafe, no_disclosure, print_unreadable, printer_not_visible
}

export type UploadRoute = "auto_approve" | "human_review";

/**
 * H7 decision rules (9.4):
 *  - clear + confident + points-only reward → AI may approve, but only when `aiAutoApprove` is on (default off);
 *  - any flag, negative content or low confidence → human;
 *  - milestones, EDC codes, demo kits, commission, listings → always human;
 *  - the AI never rejects — there is no "auto_reject" route at all.
 */
export function routeUpload(input: { purpose: UploadPurpose; rewardIsPointsOnly: boolean; autoCheck: AutoCheckResult; ai: AiPreCheck | null }, s: V33Settings): UploadRoute {
  if (!s.aiAutoApprove) return "human_review";
  if (!input.autoCheck.passed) return "human_review";
  if (input.purpose !== "video_reward" || !input.rewardIsPointsOnly) return "human_review";
  const ai = input.ai;
  if (!ai || ai.result !== "clear" || ai.flags.length > 0 || ai.confidence < s.aiMinConfidence) return "human_review";
  return "auto_approve";
}

/** 1 in N auto-approvals go into the weekly human check. Deterministic on the upload id so it can be audited. */
export function sampledForHumanCheck(uploadId: string, s: V33Settings): boolean {
  if (s.aiAutoApproveSampleRate <= 0) return false;
  let h = 0;
  for (const ch of uploadId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 1000) / 1000 < s.aiAutoApproveSampleRate;
}

export type UploadDecision = "approved" | "rejected";
export type DecisionActor = { kind: "staff"; userId: string } | { kind: "ai" };

/** Only a person rejects, and the uploader gets the reason. The AI may only approve via routeUpload. */
export function validateUploadDecision(decision: UploadDecision, actor: DecisionActor, reason: string | null | undefined, purpose: UploadPurpose): string | null {
  if (actor.kind === "ai") {
    if (decision === "rejected") return "The AI never rejects uploads (hard rule H7).";
    if (purpose !== "video_reward") return "Only a person can approve this kind of upload (hard rule H7).";
  }
  if (decision === "rejected" && !reason?.trim()) return "Give the uploader a reason.";
  return null;
}
