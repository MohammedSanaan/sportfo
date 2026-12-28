// Mirrors the member-documents bucket's own limits, so people hear about a
// problem before waiting for an upload to fail.
export const VAULT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const VAULT_MAX_BYTES = 10 * 1024 * 1024;
export const VAULT_CATEGORIES = ["identity", "certificate", "medical", "education", "sporting", "media", "resume", "other"] as const;

export function checkVaultFile(file: { type: string; size: number }): "type" | "size" | "empty" | null {
  if (!VAULT_TYPES.includes(file.type)) return "type";
  if (file.size === 0) return "empty";
  return file.size > VAULT_MAX_BYTES ? "size" : null;
}

export function titleFromFilename(name: string): string {
  const title = name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_\s]+/g, " ").trim();
  return (title || "Document").slice(0, 160);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? Math.round(mb * 10) / 10 : Math.round(mb)} MB`;
}

export type ShareState = "active" | "expired" | "revoked";
export function shareState(share: { revoked_at: string | null; expires_at: string | null }, now = Date.now()): ShareState {
  if (share.revoked_at) return "revoked";
  return share.expires_at && Date.parse(share.expires_at) <= now ? "expired" : "active";
}

/** "Chrome on Android" from a user agent; null when it isn't a browser we recognise. */
export function describeDevice(userAgent: string | null): { browser: string; system: string } | null {
  if (!userAgent) return null;
  const pick = (options: Array<[RegExp, string]>) => options.find(([pattern]) => pattern.test(userAgent))?.[1];
  const browser = pick([[/Edg/, "Edge"], [/SamsungBrowser/, "Samsung Internet"], [/OPR|Opera/, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = pick([[/Android/, "Android"], [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Windows/, "Windows"], [/Mac OS/, "Mac"], [/Linux/, "Linux"]]);
  return browser && system ? { browser, system } : null;
}
