import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

interface ChoiceProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  type: "radio" | "checkbox";
  label: ReactNode;
  hint?: ReactNode;
}

/** Radio or checkbox with a full-width tap target. */
export function Choice({ type, label, hint, className, ...input }: ChoiceProps) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-surface-muted has-checked:bg-brand-50 has-disabled:cursor-not-allowed", className)}>
      <input type={type} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500" {...input} />
      <span className="min-w-0 text-sm">
        <span className="block font-medium break-words text-ink-800">{label}</span>
        {hint && <span className="mt-0.5 block break-words text-ink-500">{hint}</span>}
      </span>
    </label>
  );
}

export function ChoiceGroup({ legend, error, hint, children, className }: { legend: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium text-ink-800">{legend}</legend>
      {hint && <p className="mt-1 text-sm leading-relaxed text-ink-500">{hint}</p>}
      <div className={cn("mt-2 flex flex-col gap-1", className)}>{children}</div>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}
