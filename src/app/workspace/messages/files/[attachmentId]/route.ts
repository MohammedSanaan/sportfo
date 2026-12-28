import { NextResponse, type NextRequest } from "next/server";
import { isUuid } from "@/features/messages/is-uuid";
import { createClient } from "@/lib/supabase/server";

// Turns an attachment into a one-minute link. The RPC and the storage
// policy both check that the reader may still open it.
export async function GET(_request: NextRequest, { params }: RouteContext<"/workspace/messages/files/[attachmentId]">) {
  const { attachmentId } = await params;
  const missing = () => new NextResponse("This document is no longer available.", { status: 404 });
  if (!isUuid(attachmentId)) return missing();
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("get_attachment_path", { p_attachment: attachmentId });
  if (error) console.error("get_attachment_path failed:", error);
  if (!path) return missing();
  const signed = await supabase.storage.from("member-documents").createSignedUrl(path, 60);
  if (signed.error) {
    console.error("createSignedUrl failed:", signed.error);
    return missing();
  }
  return NextResponse.redirect(signed.data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}
