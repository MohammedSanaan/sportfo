// Posts may only link to SportFo's own public pages. Accepts what people
// actually paste (a full address, or a path) and keeps just the path.
const PUBLIC_PAGE = /^\/((opportunities|jobs|events|services|organisations|sports)|workspace\/support)\/[A-Za-z0-9-]+$/;

export function toSharePath(value: string, siteHosts: string[]): string | null {
  const input = value.trim();
  if (!input) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : input.startsWith("/") ? `https://${siteHosts[0]}${input}` : `https://${input}`);
  } catch {
    return null;
  }
  const bare = (host: string) => host.toLowerCase().replace(/^www\./, "");
  if (!siteHosts.some((host) => bare(host) === bare(url.host))) return null;
  const path = url.pathname.replace(/\/+$/, "");
  return PUBLIC_PAGE.test(path) ? path : null;
}
