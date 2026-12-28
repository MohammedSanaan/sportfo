import { redirect } from "next/navigation";
import { isUuid } from "@/features/opportunities/roles";
import { createClient } from "@/lib/supabase/server";

// Opens a document through a one-minute link. Row and storage policies
// decide: the owner, or an organisation whose share is still in force.
export async function GET(_request: Request, { params }: RouteContext<"/workspace/applications/[id]/documents/[documentId]">) {
  const { documentId } = await params;
  const unavailable = () => new Response("This document is no longer available.", { status: 404 });
  if (!isUuid(documentId)) return unavailable();
  const supabase = await createClient();
  const { data: document } = await supabase.from("member_documents").select("path").eq("id", documentId).maybeSingle();
  if (!document) return unavailable();
  const { data, error } = await supabase.storage.from("member-documents").createSignedUrl(document.path, 60);
  if (error) {
    console.error("Signing document failed:", error);
    return unavailable();
  }
  redirect(data.signedUrl);
}
