"use client";

import { usePathname } from "next/navigation";
import { TabLinks } from "@/components/workspace/TabLinks";

interface OrgTabsProps {
  label: string;
  tabs: Array<{ href: string; label: string }>;
}

export function OrgTabs({ label, tabs }: OrgTabsProps) {
  const pathname = usePathname();
  // The first tab is the overview, whose path is a prefix of all the others.
  return (
    <TabLinks
      label={label}
      tabs={tabs.map((tab, index) => ({
        ...tab,
        active: pathname === tab.href || (index > 0 && pathname.startsWith(`${tab.href}/`)),
      }))}
    />
  );
}
