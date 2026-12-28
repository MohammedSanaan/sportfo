import type { Instrumentation } from "next";
import { logEvent } from "@/lib/observability/log";
import { pathOnly } from "@/lib/observability/redact";

export function register() {
  if (process.env.NODE_ENV !== "production") return;
  // Settings that are fine on a laptop and dangerous in public.
  if (process.env.NEXT_PUBLIC_AUTH_MODE === "demo") logEvent("error", "unsafe_configuration", { setting: "NEXT_PUBLIC_AUTH_MODE", effect: "sign-in skips phone verification" });
  if (process.env.NEXT_PUBLIC_DASHBOARD_DEMO_DATA === "true") logEvent("error", "unsafe_configuration", { setting: "NEXT_PUBLIC_DASHBOARD_DEMO_DATA", effect: "sample content is shown to real members" });
}

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const known = error instanceof Error ? error : new Error(String(error));
  logEvent("error", "request_failed", {
    message: known.message,
    name: known.name,
    // The same reference people see on the error page.
    digest: "digest" in known ? String(known.digest) : undefined,
    method: request.method,
    path: pathOnly(request.path),
    route: context.routePath,
    type: context.routeType,
    stack: known.stack?.split("\n").slice(1, 8).map((line) => line.trim()).join(" | "),
  });
};
