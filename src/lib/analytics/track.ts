import { createClient } from "@/lib/supabase/client";
import type { ProductEvent } from "./events";

type Platform = "web" | "pwa" | "android" | "ios";

function currentPlatform(): Platform {
  const capacitor = (window as Window & { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const native = capacitor?.getPlatform?.();
  if (native === "android" || native === "ios") return native;
  return window.matchMedia("(display-mode: standalone)").matches ? "pwa" : "web";
}

function hasOptedOut(): boolean {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return browser.globalPrivacyControl === true || navigator.doNotTrack === "1";
}

/** Adds one to today's total for an event. Never throws and never blocks. */
export function trackEvent(name: ProductEvent): void {
  if (typeof window === "undefined" || hasOptedOut() || !navigator.onLine) return;
  void createClient()
    .rpc("track_product_event", { p_name: name, p_platform: currentPlatform() })
    .then(undefined, () => {});
}
