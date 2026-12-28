"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { eventForPath } from "./events";
import { trackEvent } from "./track";

const SESSION_KEY = "sportfo.session-counted";
const MAX_ERRORS_PER_PAGE_LOAD = 3;

/** Mounted once in SiteChrome. Counts sessions, page types and script errors as daily totals. */
export function RouteAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      return;
    }
    trackEvent("session_started");
  }, []);

  useEffect(() => {
    const event = eventForPath(pathname);
    if (event) trackEvent(event);
  }, [pathname]);

  useEffect(() => {
    let count = 0;
    const report = () => {
      if (++count <= MAX_ERRORS_PER_PAGE_LOAD) trackEvent("client_error");
    };
    window.addEventListener("error", report);
    window.addEventListener("unhandledrejection", report);
    return () => {
      window.removeEventListener("error", report);
      window.removeEventListener("unhandledrejection", report);
    };
  }, []);

  return null;
}
