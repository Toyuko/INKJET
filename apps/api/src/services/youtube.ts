/**
 * YouTube Data API v3 — the server refreshes the channel's playlists hourly and caches them,
 * so the apps never call YouTube for the list (daily quota). Videos play in the official embedded player.
 * Unbranded agent videos must NEVER go on YouTube.
 */
import { env } from "../env";
import { redis } from "../lib/queue";

export interface YtVideo { id: string; title: string; thumb: string; publishedAt: string }
export interface YtPlaylist { id: string; title: string; videos: YtVideo[] }

const KEY = "youtube:channel";

async function yt<T>(path: string, params: Record<string, string>): Promise<T> {
  const q = new URLSearchParams({ ...params, key: env.YOUTUBE_API_KEY });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${q}`);
  if (!res.ok) throw new Error(`YouTube ${path} ${res.status}`);
  return (await res.json()) as T;
}

type Items<T> = { items: T[]; nextPageToken?: string };
type PlItem = { snippet: { title: string; publishedAt: string; resourceId: { videoId: string }; thumbnails: Record<string, { url: string }> } };

async function playlistVideos(playlistId: string): Promise<YtVideo[]> {
  const r = await yt<Items<PlItem>>("playlistItems", { part: "snippet", playlistId, maxResults: "50" });
  return r.items
    .filter((i) => i.snippet.title !== "Private video" && i.snippet.title !== "Deleted video")
    .map((i) => ({ id: i.snippet.resourceId.videoId, title: i.snippet.title, publishedAt: i.snippet.publishedAt, thumb: i.snippet.thumbnails.high?.url ?? i.snippet.thumbnails.default?.url ?? "" }));
}

export async function refreshYouTube(): Promise<YtPlaylist[]> {
  if (!env.YOUTUBE_API_KEY || !env.YOUTUBE_CHANNEL_ID) return [];
  const ch = await yt<Items<{ contentDetails: { relatedPlaylists: { uploads: string } } }>>("channels", { part: "contentDetails", id: env.YOUTUBE_CHANNEL_ID });
  const uploads = ch.items[0]?.contentDetails.relatedPlaylists.uploads;
  const pls = await yt<Items<{ id: string; snippet: { title: string } }>>("playlists", { part: "snippet", channelId: env.YOUTUBE_CHANNEL_ID, maxResults: "25" });
  const out: YtPlaylist[] = [];
  if (uploads) out.push({ id: uploads, title: "Latest", videos: await playlistVideos(uploads) });
  for (const p of pls.items) out.push({ id: p.id, title: p.snippet.title, videos: await playlistVideos(p.id) });
  // ioredis overloads vary; EX TTL via options object keeps Workers/Node stubs happy.
  await redis.set(KEY, JSON.stringify(out), { EX: 60 * 60 * 6 } as never);
  return out;
}

export async function cachedYouTube(): Promise<YtPlaylist[]> {
  const raw = await redis.get(KEY);
  return raw ? (JSON.parse(raw) as YtPlaylist[]) : [];
}
