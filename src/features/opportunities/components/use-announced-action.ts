"use client";

import { useCallback } from "react";
import { useToast } from "@/components/workspace/Toaster";
import type { ActionResult } from "@/lib/actions/result";

type FormAction = (previous: ActionResult, form: FormData) => Promise<ActionResult>;

// ActionForm announces success from an effect, which never runs when the
// refreshed page no longer contains the form (the "Pause" button is gone
// once a listing is paused). This announces as soon as the action resolves.
export function useAnnouncedAction(action: FormAction): FormAction {
  const toast = useToast();
  return useCallback(async (previous, form) => {
    const result = await action(previous, form);
    if (!result?.ok || !result.message) return result;
    toast(result.message);
    return { ...result, message: undefined };
  }, [action, toast]);
}
