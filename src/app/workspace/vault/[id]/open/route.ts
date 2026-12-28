import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

// Signs a fresh link on every click, so an old tab or a shared address
// never opens a private file for someone who has lost access.
export async function GET(request: NextRequest, { params }: RouteContext<"/workspace/vault/[id]/open">) {
  const { id } = await params;
  if (!(await getAuthUser())) return NextResponse.redirect(new URL(`/auth?next=/workspace/vault/${encodeURIComponent(id)}`, request.url));
  const supabase = await createClient();
  const { data: document } = await supabase.from("member_documents").select("title, path").eq("id", id).maybeSingle();
  if (!document) return NextResponse.redirect(new URL("/workspace/vault", request.url));
  const extension = document.path.split(".").pop();
  const download = request.nextUrl.searchParams.has("download") ? `${document.title.replace(/[/\\]/g, "-")}.${extension}` : undefined;
  const { data, error } = await supabase.storage.from("member-documents").createSignedUrl(document.path, 120, { download });
  if (error) {
    console.error("open document failed:", error);
    return NextResponse.redirect(new URL(`/workspace/vault/${encodeURIComponent(id)}`, request.url));
  }
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
