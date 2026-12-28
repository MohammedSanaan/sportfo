import Link from "next/link";
import { Suspense } from "react";
import { AuthNav } from "./AuthNav";
import { MobileMenuToggle } from "./MobileMenuToggle";
import { HeaderNavDesktop, HeaderNavMobile } from "./HeaderNav";
import { LanguageSelector } from "./LanguageSelector";
import { translate } from "@/i18n/dictionary";
import { getAuthUser } from "@/lib/supabase/auth-user";
import type { Locale } from "@/i18n/config";

function AuthNavFallback() {
  return (
    <span aria-hidden className="flex min-h-11 items-center px-3 text-sm text-transparent">
      Sign In
    </span>
  );
}

const LINKS = [
  { key: "footer.opportunities", href: "/opportunities" },
  { key: "mobileModule.site.jobs", href: "/jobs" },
  { key: "footer.events", href: "/events" },
  { key: "mobileModule.site.services", href: "/services" },
  { key: "mobileModule.site.organisations", href: "/organisations" },
  { key: "mobileModule.site.people", href: "/people" },
  { key: "footer.stories", href: "/stories" },
];
const PHONE_ONLY_LINKS = [
  { key: "footer.sports", href: "/sports" },
  { key: "mobileModule.site.help", href: "/help" },
];

export async function Header({ locale }: { locale: Locale }) {
  const t = (key: string) => translate(locale, key);
  // getAuthUser() is cache()-wrapped, so AuthNav's own call reuses this one.
  // It only decides whether to offer the workspace link; every workspace
  // page checks the session itself.
  const user = await getAuthUser();
  const links = LINKS.map((link) => ({ href: link.href, label: t(link.key) }));
  const phoneLinks = [...links, ...PHONE_ONLY_LINKS.map((link) => ({ href: link.href, label: t(link.key) }))];
  const navLabel = t("mobileModule.site.navLabel");

  return (
    <header className="sticky top-0 z-40 border-b border-border-default bg-white/95 backdrop-blur">
      {/* Full-width bar, and min-h-16 rather than a fixed height, so longer
          translations can wrap onto a second row without being clipped. */}
      <div className="relative flex min-h-16 w-full items-center gap-6 px-4 py-2 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-ink-900">
          <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            SF
          </span>
          SportFo
        </Link>

        <HeaderNavDesktop items={links} label={navLabel} />

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {user && (
            <Link
              href="/workspace"
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
            >
              {t("mobileModule.site.workspace")}
            </Link>
          )}
          <Suspense fallback={<AuthNavFallback />}>
            <div className="hidden lg:flex lg:items-center lg:gap-1">
              <AuthNav locale={locale} />
            </div>
          </Suspense>
          <LanguageSelector className="hidden lg:flex" />

          <MobileMenuToggle>
            <HeaderNavMobile items={phoneLinks} label={navLabel} />
            <div className="mt-3 border-t border-border-default pt-3">
              <Suspense fallback={null}>
                <AuthNav locale={locale} variant="mobile" />
              </Suspense>
            </div>
            {/* Placed inside the panel itself (not next to the hamburger
                trigger) so the always-visible mobile navbar stays uncrowded. */}
            <div className="mt-3 border-t border-border-default pt-3">
              <LanguageSelector />
            </div>
          </MobileMenuToggle>
        </div>
      </div>
    </header>
  );
}
