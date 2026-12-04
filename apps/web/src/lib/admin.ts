"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/** GET /v1/admin<path> */
export function useAdmin<T>(path: string, enabled = true) {
  return useQuery({ queryKey: ["admin", path], queryFn: () => api.admin.get<T>(path), enabled });
}

/** POST/PATCH/PUT to /v1/admin, then refresh every admin query (lists are small). */
export function useAdminAction<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }) });
}

export const admin = api.admin;

export async function uploadAdminFile(file: File): Promise<string> {
  const { key, url } = await admin.post<{ key: string; url: string }>("/documents/upload", { fileName: file.name, contentType: file.type || "application/octet-stream" });
  const res = await fetch(url, { method: "PUT", body: file, headers: { "content-type": file.type || "application/octet-stream" } });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return key;
}
