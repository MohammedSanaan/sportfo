// Decides where a link, deep link or notification may take someone inside
// the Android/iOS app. Everything here receives untrusted input.

/** Areas that https links open in the app. The Android manifest and the
 *  apple-app-site-association route list the same areas; a test compares them. */
export const APP_LINK_ROOTS = [
  "a", "athletes", "dashboard", "events", "jobs", "opportunities", "organisations", "people", "services", "sports", "stories", "workspace",
] as const;

// Also reachable from a notification, but not claimed from the browser.
const EXTRA_ROOTS = ["admin", "athlete", "help", "privacy", "register", "safeguarding", "terms"];

const PERMITTED = new Set<string>(["", ...APP_LINK_ROOTS, ...EXTRA_ROOTS]);

function parse(value: unknown, base: string): URL | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return null;
  // Control characters and backslashes are how "/\evil.example" style tricks work.
  for (const char of value) if (char <= " " || char === "\\" || char === "\u007f") return null;
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

/** An internal path (with query and hash) if `value` points at a permitted page of this app, otherwise null. */
export function permittedPath(value: unknown, origin: string): string | null {
  const url = parse(value, origin);
  if (!url || url.origin !== origin || url.username || url.password) return null;
  let root: string;
  try {
    root = decodeURIComponent(url.pathname.split("/")[1] ?? "");
  } catch {
    return null;
  }
  if (!PERMITTED.has(root) || url.pathname.startsWith("//")) return null;
  return url.pathname + url.search + url.hash;
}

export type LinkKind = "internal" | "download" | "external" | "ignore";

// Routes that answer with a file, or redirect to a signed one, rather than a page.
const FILE_ROUTE = /^\/workspace\/(vault\/[^/]+\/open|applications\/[^/]+\/documents\/[^/]+|messages\/files\/[^/]+|institution\/[^/]+\/codes|institution\/template|(.+\/)?export)$/;

/** What the app should do with a clicked link. "ignore" leaves the browser's own behaviour. */
export function classifyLink(href: string, origin: string, storageOrigin: string | null, hasDownloadAttribute = false): LinkKind {
  const url = parse(href, origin);
  if (!url) return "ignore";
  if (url.protocol === "blob:") return hasDownloadAttribute && url.origin === origin ? "download" : "ignore";
  if (storageOrigin && url.origin === storageOrigin) return url.pathname.startsWith("/storage/v1/object/") ? "download" : "external";
  if (url.origin === origin) return hasDownloadAttribute || FILE_ROUTE.test(url.pathname) ? "download" : "internal";
  return url.protocol === "https:" || url.protocol === "http:" ? "external" : "ignore";
}

const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
  "text/csv": "csv", "text/calendar": "ics", "video/mp4": "mp4", "video/quicktime": "mov", "application/json": "json",
};

/** A safe file name for the device: no folders, no hidden files, a sensible extension. */
export function downloadFileName(suggested: string | null | undefined, href: string, mimeType: string): string {
  let raw = suggested?.trim() ?? "";
  if (!raw) {
    try {
      const url = new URL(href);
      raw = url.protocol === "blob:" ? "" : url.searchParams.get("download") || decodeURIComponent(url.pathname.split("/").pop() ?? "");
    } catch {
      raw = "";
    }
  }
  const extension = EXTENSIONS[mimeType.split(";")[0].trim().toLowerCase()];
  let name = (raw.split(/[\\/]/).pop() ?? "").replace(/[^\p{L}\p{M}\p{N} ._()-]/gu, "").replace(/^[.\s]+/, "").slice(-100).trim();
  if (!name) name = "sportfo-file";
  if (!/\.[a-z0-9]{2,5}$/i.test(name) && extension) name = `${name}.${extension}`;
  return name;
}

/** FCM tokens are url-safe text with ":"; APNs tokens are hex. Anything else is refused. */
export function isPushToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_:.-]{32,4096}$/.test(value);
}

export type BackAction = "close-dialog" | "history" | "minimise";

/** Android back: close what is open, then go back, then leave the app from a starting page. */
export function backAction(state: { hasOpenDialog: boolean; canGoBack: boolean; pathname: string }): BackAction {
  if (state.hasOpenDialog) return "close-dialog";
  if (!state.canGoBack || state.pathname === "/" || state.pathname === "/workspace" || state.pathname === "/dashboard") return "minimise";
  return "history";
}
