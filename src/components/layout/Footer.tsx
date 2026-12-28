import type { ComponentType, SVGProps } from "react";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { translate } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/config";
import { SUPPORT_EMAIL } from "@/lib/contact";
import { isSafeExternalUrl } from "@/lib/url";
import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  WhatsAppIcon,
  XIcon,
  YouTubeIcon,
} from "./FooterSocialIcons";

// Set the matching variable to an https address (see .env.example) and the
// icon appears. Channels without one are left out.
const SOCIAL_LINKS: { label: string; url: string | undefined; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { label: "Facebook", url: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK_URL, Icon: FacebookIcon },
  { label: "Instagram", url: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL, Icon: InstagramIcon },
  { label: "X", url: process.env.NEXT_PUBLIC_SOCIAL_X_URL, Icon: XIcon },
  { label: "YouTube", url: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL, Icon: YouTubeIcon },
  { label: "WhatsApp", url: process.env.NEXT_PUBLIC_SOCIAL_WHATSAPP_URL, Icon: WhatsAppIcon },
  { label: "LinkedIn", url: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN_URL, Icon: LinkedInIcon },
];

const COLUMNS = [
  {
    title: "footer.discover",
    links: [
      { key: "footer.opportunities", href: "/opportunities" },
      { key: "mobileModule.site.jobs", href: "/jobs" },
      { key: "footer.eventsTrials", href: "/events" },
      { key: "footer.sports", href: "/sports" },
      { key: "footer.stories", href: "/stories" },
    ],
  },
  {
    title: "footer.community",
    links: [
      { key: "mobileModule.site.people", href: "/people" },
      { key: "mobileModule.site.organisations", href: "/organisations" },
      { key: "footer.sportsServices", href: "/services" },
      { key: "nav.joinSportfo", href: "/#community" },
      { key: "footer.aboutSportfo", href: "/#about" },
    ],
  },
  {
    title: "mobileModule.site.support",
    links: [
      { key: "mobileModule.site.help", href: "/help" },
      { key: "mobileModule.site.safeguarding", href: "/safeguarding" },
      { key: "footer.privacyPolicy", href: "/privacy" },
      { key: "footer.termsOfService", href: "/terms" },
    ],
  },
];

const linkClassName = "inline-flex min-h-11 items-center rounded text-sm text-white/75 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none sm:min-h-9";

export function Footer({ locale }: { locale: Locale }) {
  const t = (key: string) => translate(locale, key);
  const socials = SOCIAL_LINKS.filter(({ url }) => isSafeExternalUrl(url));

  return (
    <footer className="bg-navy-950 text-white">
      <Container className="grid grid-cols-2 gap-x-6 gap-y-10 py-14 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-bold tracking-tight">
            <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm">SF</span>
            SportFo
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/75">{t("footer.tagline")}</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className={`${linkClassName} mt-2`}>{SUPPORT_EMAIL}</a>
          {socials.length > 0 && (
            <ul aria-label={t("footer.followUs")} className="mt-2 -ml-2 flex flex-wrap">
              {socials.map(({ label, url, Icon }) => (
                <li key={label}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="flex h-11 w-11 items-center justify-center rounded-lg text-white/75 hover:text-white">
                    <span className="sr-only">{label}</span>
                    <Icon className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={t(column.title)}>
            <h2 className="text-sm font-semibold">{t(column.title)}</h2>
            <ul className="mt-2 flex flex-col sm:mt-3">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClassName}>{t(link.key)}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>

      <Container>
        <p className="border-t border-white/15 py-6 text-xs text-white/70">
          &copy; {new Date().getFullYear()} {t("footer.copyright")}
        </p>
      </Container>
    </footer>
  );
}
