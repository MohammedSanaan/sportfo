import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Development only: lets the Android emulator load the dev server.
  allowedDevOrigins: ["10.0.2.2"],
  images: {
    // Next 16 restricts next/image `quality` to this allowlist -- 75 stays
    // the default everywhere; 90 is opt-in for the sports gallery carousel,
    // whose small 3D-transformed cards read soft/blurry at the default.
    qualities: [75, 90],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders({ supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, isDev: process.env.NODE_ENV === "development" }) },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
