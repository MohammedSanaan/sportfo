"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck, Bell, BriefcaseBusiness, Building2, CalendarDays, CircleUserRound, FolderLock, Goal, GraduationCap, HandCoins, HeartHandshake,
  House, ListChecks, Menu, MessageSquare, Newspaper, Route, Search, Settings, ShieldCheck, Sparkles, Stethoscope, Store, Telescope, Trophy, UserSearch, X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useTranslation } from "@/i18n/LocaleProvider";
import { isActivePath, type NavEntry, type NavGroup, type NavIcon } from "./nav";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: House, profile: CircleUserRound, journey: Route, goals: Goal, vault: FolderLock, verification: BadgeCheck, calendar: CalendarDays,
  messages: MessageSquare, notifications: Bell, network: Newspaper, opportunities: Sparkles, jobs: BriefcaseBusiness, events: Trophy,
  services: Stethoscope, support: HandCoins, people: Search, applications: ListChecks, guardian: HeartHandshake, organisations: Building2,
  institution: GraduationCap, talent: UserSearch, scouting: Telescope, listings: Store, settings: Settings, admin: ShieldCheck,
};

function NavLink({ entry, onNavigate }: { entry: NavEntry; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const Icon = ICONS[entry.key];
  const active = isActivePath(pathname, entry.href);
  return (
    <Link
      href={entry.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] transition-colors",
        active ? "bg-brand-50 font-semibold text-brand-700" : "font-medium text-ink-600 hover:bg-slate-100 hover:text-ink-900",
      )}
    >
      <Icon aria-hidden strokeWidth={active ? 2.2 : 1.8} className="h-[18px] w-[18px] shrink-0" />
      <span className="min-w-0">{t(`workspace.nav.${entry.key}`)}</span>
    </Link>
  );
}

export function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.key}>
          <p className="mb-1.5 px-3 text-xs font-semibold text-ink-400">{t(`workspace.nav.groups.${group.key}`)}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((entry) => (
              <li key={entry.key}><NavLink entry={entry} onNavigate={onNavigate} /></li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Phone and tablet menu: a left drawer built on native <dialog>. */
export function NavDrawer({ groups, footer }: { groups: NavGroup[]; footer?: ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  useEffect(() => ref.current?.close(), [pathname]);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} aria-label={t("workspace.nav.open")} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-700 hover:bg-slate-100 lg:hidden">
        <Menu aria-hidden className="h-5 w-5" />
      </button>
      <dialog
        ref={ref}
        aria-label={t("workspace.nav.label")}
        onClick={(event) => event.target === event.currentTarget && close()}
        className="workspace-drawer m-0 h-dvh max-h-none w-[19rem] max-w-[86vw] overflow-y-auto bg-surface p-0 shadow-2xl backdrop:bg-navy-950/50"
      >
        <div className="flex min-h-full flex-col p-4">
          <div className="mb-4 flex items-center justify-between pl-3">
            <span className="text-lg font-extrabold tracking-tight text-ink-900">Sport<span className="text-brand-600">Fo</span></span>
            <button type="button" onClick={close} aria-label={t("workspace.nav.close")} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-slate-100">
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>
          <NavList groups={groups} onNavigate={close} />
          {footer && <div className="mt-6 border-t border-border-default pt-4">{footer}</div>}
        </div>
      </dialog>
    </>
  );
}

const TAB_KEYS: NavIcon[] = ["home", "network", "opportunities", "messages", "profile"];

/** Thumb-reach tab bar for phones and the mobile wrapper. */
export function BottomTabs({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const entries = groups.flatMap((group) => group.items);
  const tabs = TAB_KEYS.map((key) => entries.find((entry) => entry.key === key)).filter((entry): entry is NavEntry => Boolean(entry));
  return (
    <nav aria-label={t("workspace.nav.label")} className="fixed inset-x-0 bottom-0 z-20 border-t border-border-default bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map((entry) => {
          const Icon = ICONS[entry.key];
          const active = isActivePath(pathname, entry.href);
          return (
            <li key={entry.key}>
              <Link href={entry.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium", active ? "text-brand-700" : "text-ink-500")}>
                <Icon aria-hidden strokeWidth={active ? 2.3 : 1.8} className="h-5 w-5" />
                <span className="max-w-full truncate">{t(`workspace.nav.tabs.${entry.key}`)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
