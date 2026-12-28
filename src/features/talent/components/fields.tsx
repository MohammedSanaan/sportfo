import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

interface ChoiceProps extends InputHTMLAttributes<HTMLInputElement> { label: ReactNode; hint?: string }

/** A checkbox or radio whose whole row is the tap target. */
export function Choice({ label, hint, type = "checkbox", className, ...input }: ChoiceProps) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-default px-3.5 py-3 text-sm text-ink-800 transition-colors hover:bg-surface-muted has-checked:border-brand-500 has-checked:bg-brand-50/50 has-focus-visible:ring-2 has-focus-visible:ring-brand-500", className)}>
      <input type={type} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600 focus:outline-none" {...input} />
      <span className="min-w-0">
        <span className="font-medium">{label}</span>
        {hint && <span className="mt-0.5 block leading-relaxed text-ink-500">{hint}</span>}
      </span>
    </label>
  );
}

export function FieldGroup({ legend, hint, error, children, className }: { legend: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium text-ink-800">{legend}</legend>
      {hint && <p className="mt-1 text-sm leading-relaxed text-ink-500">{hint}</p>}
      <div className={cn("mt-2.5 grid gap-2.5", className)}>{children}</div>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}

export function Facts({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  const shown = items.filter((item) => item.value !== null && item.value !== undefined && item.value !== "");
  return (
    <dl className={cn("grid gap-x-8 gap-y-4 sm:grid-cols-2", className)}>
      {shown.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-sm text-ink-500">{item.label}</dt>
          <dd className="mt-0.5 text-[15px] font-medium break-words text-ink-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Prose({ title, children }: { title: string; children: string | null | undefined }) {
  if (!children) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
      <p className="mt-1 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-600">{children}</p>
    </div>
  );
}
