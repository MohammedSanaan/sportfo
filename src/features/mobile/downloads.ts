import { downloadFileName } from "./links";
import type { Native } from "./native";

const MAX_BYTES = 50 * 1024 * 1024;
const FOLDER = "shared";

export type DownloadResult = "done" | "too-large" | "failed";

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Web views can't save files themselves. This fetches the file inside the
 *  app, puts it in the app's private temporary folder and opens the phone's
 *  own "open or save" sheet, so a private link never reaches another app. */
export async function openDownload(native: Native, href: string, suggestedName: string | null): Promise<DownloadResult> {
  const { Filesystem, Share } = native.plugins;
  if (!Filesystem || !Share) return "failed";
  try {
    const sameOrigin = new URL(href, location.origin).origin === location.origin;
    const response = await fetch(href, { credentials: sameOrigin ? "same-origin" : "omit" });
    if (!response.ok) return "failed";
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) return "too-large";
    const blob = await response.blob();
    if (blob.size > MAX_BYTES) return "too-large";
    // A file route sends people without access to a page instead.
    if (blob.type.startsWith("text/html")) return "failed";
    const disposition = /filename="?([^";]+)"?/i.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? null;
    const name = downloadFileName(suggestedName || disposition, response.url || href, blob.type);
    // Only the latest file is kept on the phone.
    await Filesystem.rmdir({ path: FOLDER, directory: "CACHE", recursive: true }).catch(() => {});
    const { uri } = await Filesystem.writeFile({ path: `${FOLDER}/${name}`, data: await toBase64(blob), directory: "CACHE", recursive: true });
    // Closing the sheet rejects on some systems; that is not a failure.
    await Share.share({ files: [uri], dialogTitle: name }).catch(() => {});
    return "done";
  } catch {
    return "failed";
  }
}
