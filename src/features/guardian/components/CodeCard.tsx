"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";

interface CodeCardProps { label: string; value: string; copyLabel: string; copiedLabel: string; note: string }

/** A secret shown once, with a copy button. The value stays selectable if the clipboard is blocked. */
export function CodeCard({ label, value, copyLabel, copiedLabel, note }: CodeCardProps) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };
  return (
    <div className="rounded-xl bg-surface-muted p-4">
      <p className="text-sm font-medium text-ink-600">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold break-all text-ink-900 select-all">{value}</p>
      <button type="button" onClick={copy} className={buttonClass("secondary", "mt-3")}>
        {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
        <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
      </button>
      <p className="mt-3 text-sm leading-relaxed text-ink-500">{note}</p>
    </div>
  );
}
