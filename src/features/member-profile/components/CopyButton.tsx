"use client";

import { Copy } from "lucide-react";
import { useToast } from "@/components/workspace/Toaster";
import { buttonClass, type ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";

/** `path` is copied as a full link on this site; `value` is copied as is. */
export function CopyButton({ value, path, label, variant = "secondary" }: { value?: string; path?: string; label: string; variant?: ButtonVariant }) {
  const { t } = useTranslation();
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(path ? window.location.origin + path : (value ?? ""));
      toast(t("profileModule.profile.copied"));
    } catch {
      // Clipboard blocked: the text beside the button can still be selected.
    }
  };
  return (
    <button type="button" onClick={copy} className={buttonClass(variant)}>
      <Copy aria-hidden className="h-4 w-4" />
      {label}
    </button>
  );
}
