import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { openNotification } from "@/features/notifications/open";
import { createClient } from "@/lib/supabase/server";

// Where a tapped push notification lands: marks it read and goes to its
// page. Signed-out visitors were already sent to sign in by the proxy,
// which brings them back here afterwards.
export async function GET(request: NextRequest, { params }: RouteContext<"/workspace/notifications/[id]">) {
  const { id } = await params;
  const destination = await openNotification(await createClient(), id);
  revalidatePath("/workspace", "layout");
  return NextResponse.redirect(new URL(destination, request.url));
}
