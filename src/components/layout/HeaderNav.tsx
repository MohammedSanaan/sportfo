"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useCloseMobileMenu } from "./MobileMenuToggle";

export type NavItem = { href: string; label: string };

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

// whitespace-nowrap keeps each label on one line; longer translations wrap
// the row as a whole, and the header grows with it (min-h-16 in Header).
export function HeaderNavDesktop({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="hidden flex-wrap items-center gap-x-0.5 lg:flex">
      {items.map((item) => {
        const active = isCurrent(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-lg px-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none xl:px-3",
              // The last link (Stories) waits for wider screens; it is in the footer too.
              "last:max-xl:hidden",
              active ? "text-brand-700" : "text-ink-600 hover:bg-surface-muted hover:text-ink-900",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function HeaderNavMobile({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  const closeMenu = useCloseMobileMenu();
  return (
    <nav aria-label={label} className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = isCurrent(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={closeMenu}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-lg px-3 text-base font-medium",
              active ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-surface-muted",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
