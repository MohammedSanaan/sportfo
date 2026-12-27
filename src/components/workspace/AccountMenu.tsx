"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/config";

interface AccountMenuProps { name: string | null; sportfoId: string | null; photoUrl: string | null; locale: Locale }

export function AccountMenu({ name, sportfoId, photoUrl, locale }: AccountMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const linkClass = "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-700 hover:bg-slate-100";
  return (
    <div ref={container} className="relative">
      <button ref={trigger} type="button" aria-expanded={open} aria-label={t("workspace.account.menu")} onClick={() => setOpen((value) => !value)} className="flex h-11 items-center rounded-full p-1 hover:bg-slate-100">
        <AthleteAvatar fullName={name} photoUrl={photoUrl} size="sm" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-border-default bg-surface p-2 shadow-xl">
          <div className="border-b border-border-default px-3 pt-2 pb-3">
            <p className="truncate font-semibold text-ink-900">{name ?? t("account.sportfoUser")}</p>
            {sportfoId && <p className="mt-0.5 text-sm text-ink-500 tabular-nums">{sportfoId}</p>}
          </div>
          <div className="py-1" onClick={() => setOpen(false)}>
            <Link href="/workspace/profile" className={linkClass}>{t("workspace.account.profile")}</Link>
            <Link href="/workspace/settings" className={linkClass}>{t("workspace.account.settings")}</Link>
            <Link href="/" className={linkClass}>{t("workspace.account.publicSite")}</Link>
          </div>
          <LogoutButton locale={locale} label={t("account.signOut")} busyLabel={t("nav.loggingOut")} className="flex min-h-11 w-full items-center justify-start rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50" />
        </div>
      )}
    </div>
  );
}
