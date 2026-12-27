import type { ReactNode } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import { AccountMenu } from "@/components/workspace/AccountMenu";
import { getServerTranslations } from "@/i18n/server";
import { getAccess } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { buildNav } from "./nav";
import { ToastProvider } from "./Toaster";
import { BottomTabs, NavDrawer, NavList } from "./WorkspaceNav";

// Chrome for every signed-in page. Route layouts guard access before
// rendering this; it assumes a session exists.
export async function WorkspaceShell({ children }: { children: ReactNode }) {
  const [user, access, supabase, { t, locale }] = await Promise.all([getAuthUser(), getAccess(), createClient(), getServerTranslations()]);
  const me = user ? (await getMemberCards(supabase, [user.id])).get(user.id) : undefined;
  const groups = buildNav(access);
  const unread = access.unread_notifications;

  return (
    <ToastProvider>
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:shadow-lg">
        {t("workspace.nav.skip")}
      </a>
      <header className="sticky top-0 z-20 border-b border-border-default bg-surface/90 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 sm:px-6">
          <NavDrawer groups={groups} footer={<LanguageSelector />} />
          <Link href="/workspace" className="rounded-lg text-xl font-extrabold tracking-tight text-ink-900 lg:w-56">
            Sport<span className="text-brand-600">Fo</span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            <div className="hidden sm:block"><LanguageSelector /></div>
            <Link
              href="/workspace/notifications"
              aria-label={unread > 0 ? t("workspace.notificationsWithCount", { count: unread }) : t("workspace.nav.notifications")}
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-ink-600 hover:bg-slate-100"
            >
              <Bell aria-hidden className="h-5 w-5" strokeWidth={1.8} />
              {unread > 0 && (
                <span aria-hidden className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
            <AccountMenu name={me?.displayName ?? null} sportfoId={me?.sportfoId ?? null} photoUrl={me?.photoUrl ?? null} locale={locale} />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-8 px-4 sm:px-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav aria-label={t("workspace.nav.label")} className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto py-6 pr-1 [scrollbar-width:thin]">
            <NavList groups={groups} />
          </nav>
        </aside>
        <main id="workspace-content" className="flex min-w-0 flex-1 flex-col gap-7 pt-7 pb-28 lg:pb-16">{children}</main>
      </div>
      <BottomTabs groups={groups} />
    </ToastProvider>
  );
}
