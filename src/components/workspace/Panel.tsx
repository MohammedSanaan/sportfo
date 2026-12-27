import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface PanelProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** The standard white surface. `flush` lists should pass their own padding. */
export function Panel({ title, description, action, children, className }: PanelProps) {
  return (
    <section className={cn("rounded-2xl border border-border-default bg-surface p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className={cn("mb-4 flex min-h-8 flex-wrap justify-between gap-x-3 gap-y-2", description ? "items-start" : "items-center")}>
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold tracking-tight text-ink-900">{title}</h2>}
            {description && <p className="mt-1 text-sm leading-relaxed text-ink-500">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
