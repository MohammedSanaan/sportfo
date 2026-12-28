"use client";

import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { TabLinks } from "@/components/workspace/TabLinks";
import { useTranslation } from "@/i18n/LocaleProvider";

export function InstitutionHeader({ base, name }: { base: string; name: string }) {
  const { t } = useTranslation();
  const path = usePathname();
  // A single record has its own title and back link.
  if (path.startsWith(`${base}/members/`)) return null;
  const isCohorts = path.startsWith(`${base}/cohorts`);
  const isImports = path.startsWith(`${base}/import`);
  return (
    <>
      <PageHeader title={name} description={t("institutionModule.members.description")} />
      <TabLinks label={t("institutionModule.tabs.label")} tabs={[
        { href: base, label: t("institutionModule.tabs.members"), active: !isCohorts && !isImports },
        { href: `${base}/cohorts`, label: t("institutionModule.tabs.cohorts"), active: isCohorts },
        { href: `${base}/imports`, label: t("institutionModule.tabs.imports"), active: isImports },
      ]} />
    </>
  );
}
