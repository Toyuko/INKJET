/** Pick or capture a photo / video / file and upload it straight to storage with a signed URL. */
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { api } from "./api";

export type Purpose = "po" | "rfq" | "ticket" | "video" | "trade_in" | "trial" | "registration" | "chat" | "lead";

async function put(uri: string, name: string, type: string, purpose: Purpose): Promise<string> {
  const { key, url } = await api.uploads.presign(purpose, name, type);
  const file = new File(uri);
  const res = await fetch(url, { method: "PUT", headers: { "content-type": type }, body: await file.bytes() });
  if (!res.ok) throw new Error("Upload failed — check your connection and try again.");
  return key;
}

export async function takePhoto(purpose: Purpose): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ quality: 0.7, mediaTypes: ["images"] });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  return put(a.uri, a.fileName ?? "photo.jpg", a.mimeType ?? "image/jpeg", purpose);
}

export async function pickMedia(purpose: Purpose, kind: "images" | "videos" | "both" = "both"): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, mediaTypes: kind === "both" ? ["images", "videos"] : [kind], videoMaxDuration: 180 });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  return put(a.uri, a.fileName ?? (a.type === "video" ? "video.mp4" : "photo.jpg"), a.mimeType ?? (a.type === "video" ? "video/mp4" : "image/jpeg"), purpose);
}

export async function recordVideo(purpose: Purpose): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["videos"], videoMaxDuration: 180, videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  if ((a.duration ?? 0) > 0 && (a.duration ?? 0) < 15000) throw new Error("Videos need to be at least 15 seconds.");
  return put(a.uri, a.fileName ?? "video.mp4", a.mimeType ?? "video/mp4", purpose);
}

export async function pickFile(purpose: Purpose): Promise<{ key: string; name: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  return { key: await put(a.uri, a.name, a.mimeType ?? "application/octet-stream", purpose), name: a.name };
}
