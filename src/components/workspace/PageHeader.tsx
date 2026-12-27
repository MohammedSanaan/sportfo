import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description?: string;
  back?: { href: string; label: string };
  /** Primary action(s), right-aligned on wide screens. */
  actions?: ReactNode;
}

export function PageHeader({ title, description, back, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex w-fit items-center gap-1 rounded text-sm font-medium text-ink-500 hover:text-brand-700">
          <ChevronLeft aria-hidden className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-balance text-ink-900 sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-[15px] leading-relaxed text-pretty text-ink-500">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      </div>
    </header>
  );
}
