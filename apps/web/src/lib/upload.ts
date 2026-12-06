"use client";
/** Direct-to-storage upload via the API's presigned URL. Throws with a readable message on failure. */
import { api } from "@/lib/api";

export const MAX_UPLOAD_MB = 25;

export async function uploadFile(purpose: "po" | "lead" | "rfq" | "ticket", file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`That file is over ${MAX_UPLOAD_MB} MB.`);
  const type = file.type || "application/octet-stream";
  const { key, url } = await api.uploads.presign(purpose, file.name, type);
  const put = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": type } });
  if (!put.ok) throw new Error("Could not upload that file. Try again.");
  return key;
}
