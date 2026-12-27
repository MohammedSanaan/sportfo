import Link from "next/link";
import { cn } from "@/lib/cn";

export interface TabLink { href: string; label: string; active: boolean; count?: number }

/** URL-driven tabs: each tab is a real link, so back/refresh/share all work. */
export function TabLinks({ tabs, label }: { tabs: TabLink[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-1 border-b border-border-default">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap transition-colors",
                tab.active ? "border-b-brand-600 text-brand-700" : "border-b-transparent text-ink-500 hover:text-ink-900",
              )}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-ink-600 tabular-nums">{tab.count}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
