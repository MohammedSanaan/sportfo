"use client";

import { useEffect } from "react";
import { recordPostingViewAction } from "../actions";

/** Counts one view per listing per browser session. */
export function ViewCounter({ id }: { id: string }) {
  useEffect(() => {
    const key = `posting-viewed-${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return; // Storage is blocked, so we can't avoid double counting.
    }
    void recordPostingViewAction(id).catch(() => {});
  }, [id]);
  return null;
}
