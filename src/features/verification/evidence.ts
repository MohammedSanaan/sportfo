import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export interface EvidenceFile { path: string; title: string | null; mimeType: string | null; url: string | null }

const LINK_SECONDS = 600;

// Links are created with the viewer's own session, so storage policies
// decide whether they may see each file. They stop working after ten
// minutes; reloading the page makes new ones.
export async function getEvidenceFiles(supabase: SupabaseClient<Database>, paths: string[]): Promise<EvidenceFile[]> {
  if (paths.length === 0) return [];
  const [documents, signed] = await Promise.all([
    supabase.from("member_documents").select("path, title, mime_type").in("path", paths),
    supabase.storage.from("member-documents").createSignedUrls(paths, LINK_SECONDS),
  ]);
  if (documents.error) console.error("evidence documents failed:", documents.error);
  if (signed.error) console.error("evidence links failed:", signed.error);
  const details = new Map((documents.data ?? []).map((row) => [row.path, row]));
  const links = new Map((signed.data ?? []).map((row) => [row.path, row.error ? null : row.signedUrl]));
  return paths.map((path) => ({
    path,
    title: details.get(path)?.title ?? null,
    mimeType: details.get(path)?.mime_type ?? null,
    url: links.get(path) || null,
  }));
}
