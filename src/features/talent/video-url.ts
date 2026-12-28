export type VideoProvider = "youtube" | "vimeo" | "drive";
export interface ParsedVideo { provider: VideoProvider; id: string; hash: string | null }

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

/** Accepts only the hosts we can embed safely; anything else is null. */
export function parseVideoUrl(raw: string): ParsedVideo | null {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (url.hostname === "youtu.be" || YOUTUBE_HOSTS.has(url.hostname)) {
    const id = url.hostname === "youtu.be" ? parts[0]
      : parts[0] === "watch" ? url.searchParams.get("v")
      : ["embed", "shorts", "live"].includes(parts[0] ?? "") ? parts[1] : null;
    return id && /^[\w-]{11}$/.test(id) ? { provider: "youtube", id, hash: null } : null;
  }
  if (VIMEO_HOSTS.has(url.hostname)) {
    const at = parts.findIndex((part) => /^\d{5,12}$/.test(part));
    if (at < 0) return null;
    const hash = url.searchParams.get("h") ?? parts[at + 1] ?? null;
    return { provider: "vimeo", id: parts[at], hash: hash && /^[a-f0-9]{6,20}$/.test(hash) ? hash : null };
  }
  if (url.hostname === "drive.google.com") {
    const id = parts[0] === "file" && parts[1] === "d" ? parts[2] : parts[0] === "open" ? url.searchParams.get("id") : null;
    return id && /^[\w-]{20,80}$/.test(id) ? { provider: "drive", id, hash: null } : null;
  }
  return null;
}

/** Privacy-friendly player address, or null for Drive, which has no cookie-free player and opens in its own tab. */
export function embedUrl({ provider, id, hash }: ParsedVideo, startSeconds = 0): string | null {
  const start = Math.max(0, Math.floor(startSeconds));
  if (provider === "youtube") return `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1&start=${start}`;
  if (provider === "vimeo") return `https://player.vimeo.com/video/${id}?dnt=1&autoplay=1${hash ? `&h=${hash}` : ""}#t=${start}s`;
  return null;
}

/** "75", "1:15" or "1:02:03" to seconds; null when it isn't a time. */
export function parseTimestamp(value: string): number | null {
  if (!/^\d{1,5}$|^\d{1,3}:[0-5]\d$|^\d{1,2}:[0-5]\d:[0-5]\d$/.test(value.trim())) return null;
  const seconds = value.trim().split(":").reduce((total, part) => total * 60 + Number(part), 0);
  return seconds <= 43_200 ? seconds : null;
}

export function formatTimestamp(total: number): string {
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const tail = `${String(minutes).padStart(hours ? 2 : 1, "0")}:${String(seconds).padStart(2, "0")}`;
  return hours ? `${hours}:${tail}` : tail;
}
