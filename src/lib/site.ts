/** The public address of this deployment, used in robots.txt, the sitemap and social previews. */
export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  try {
    return new URL(configured || "http://localhost:3000").origin;
  } catch {
    return "http://localhost:3000";
  }
}
