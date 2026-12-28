"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Runs `callback` every `delay` ms while the tab is visible, and at once
 * when the person returns to it or reconnects. Waits for each run to finish
 * before scheduling the next, so a slow connection never piles up requests.
 */
export function useVisibleInterval(callback: () => void | Promise<void>, delay: number) {
  const run = useEffectEvent(callback);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;
    const schedule = () => {
      clearTimeout(timer);
      if (!stopped && document.visibilityState === "visible") timer = setTimeout(tick, delay);
    };
    const tick = async () => {
      if (running) return;
      // The "online" event wakes it again.
      if (!navigator.onLine) return;
      running = true;
      try {
        await run();
      } finally {
        running = false;
        schedule();
      }
    };
    const wake = () => (document.visibilityState === "visible" ? void tick() : clearTimeout(timer));
    schedule();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [delay]);
}
