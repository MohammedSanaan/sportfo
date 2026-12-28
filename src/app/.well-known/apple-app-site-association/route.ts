import { APP_LINK_ROOTS } from "@/features/mobile/links";

export const dynamic = "force-dynamic";

// Lets iOS open SportFo links in the app. MOBILE_IOS_APP_ID is the Apple
// team ID and bundle ID joined by a dot, for example ABCDE12345.com.example.app.
export function GET() {
  const appId = process.env.MOBILE_IOS_APP_ID?.trim();
  if (!appId || !/^[A-Z0-9]{10}\.[A-Za-z0-9.-]+$/.test(appId)) return new Response(null, { status: 404 });
  const components = [{ "/": "/" }, ...APP_LINK_ROOTS.flatMap((root) => [{ "/": `/${root}` }, { "/": `/${root}/*` }])];
  return Response.json({ applinks: { details: [{ appIDs: [appId], components }] } }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
