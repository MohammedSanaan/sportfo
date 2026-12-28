import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

export async function Pager({ page, total, size, path, params }: { page: number; total: number; size: number; path: string; params: Record<string, string | null | undefined> }) {
  const { t } = await getServerTranslations();
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages < 2) return null;
  const href = (next: number) => {
    const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])));
    if (next > 1) query.set("page", String(next));
    return query.size ? `${path}?${query}` : path;
  };
  return (
    <nav aria-label={t("workspace.pageOf", { page, total: pages })} className="flex items-center justify-between gap-4">
      {page > 1 ? <Link prefetch={false} href={href(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
      <span className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</span>
      {page < pages ? <Link prefetch={false} href={href(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
    </nav>
  );
}
