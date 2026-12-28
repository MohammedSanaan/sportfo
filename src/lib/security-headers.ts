const VIDEO_HOSTS = ["https://www.youtube-nocookie.com", "https://player.vimeo.com", "https://drive.google.com"];

/** Security headers for every response. Used by next.config.ts. */
export function securityHeaders({ supabaseUrl, isDev }: { supabaseUrl: string | undefined; isDev: boolean }) {
  let api = "";
  let socket = "";
  try {
    const url = new URL(supabaseUrl ?? "");
    api = url.origin;
    socket = `${url.protocol === "https:" ? "wss" : "ws"}://${url.host}`;
  } catch {
    // Without Supabase settings the app reports the problem itself.
  }

  const directives: Record<string, (string | false)[]> = {
    "default-src": ["'self'"],
    // Next.js writes small inline scripts into each page. Replacing
    // 'unsafe-inline' needs a per-request nonce from src/proxy.ts; see
    // docs/ARCHITECTURE.md. Development tooling also needs eval.
    "script-src": ["'self'", "'unsafe-inline'", isDev && "'unsafe-eval'"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", api],
    "media-src": ["'self'", "blob:", api],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "blob:", api, socket, isDev && "ws:"],
    // The Supabase origin serves previews of private PDFs.
    "frame-src": ["'self'", "blob:", api, ...VIDEO_HOSTS],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.filter(Boolean).join(" ")}`).join("; ");

  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), serial=()" },
    ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]),
  ];
}
