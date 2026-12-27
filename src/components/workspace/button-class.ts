import { cn } from "@/lib/cn";

// Workspace buttons and button-styled links share this. Unlike ui/Button,
// it can style an <a>/<Link>, and grows with long translated labels.
const VARIANTS = {
  primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700",
  secondary: "border border-border-strong bg-surface text-ink-800 hover:bg-surface-muted",
  quiet: "text-brand-700 hover:bg-brand-50",
  danger: "border border-red-200 bg-surface text-red-700 hover:bg-red-50",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export function buttonClass(variant: ButtonVariant = "primary", className?: string): string {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2 text-center text-sm font-semibold transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.98] motion-reduce:active:scale-100",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTS[variant],
    className,
  );
}
