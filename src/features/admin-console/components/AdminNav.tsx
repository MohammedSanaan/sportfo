"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { TabLinks } from "@/components/workspace/TabLinks";
import { useTranslation } from "@/i18n/LocaleProvider";

export function AdminNav({ sections }: { sections: string[] }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  // On a phone the current tab can be off to the right.
  useEffect(() => {
    ref.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <div ref={ref}><TabLinks
      label={t("adminModule.nav.label")}
      tabs={sections.map((key) => ({
        href: `/admin/${key}`,
        label: t(`adminModule.nav.${key}`),
        active: pathname === `/admin/${key}` || pathname.startsWith(`/admin/${key}/`),
      }))}
    /></div>
  );
}
