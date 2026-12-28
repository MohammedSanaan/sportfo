import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

interface PaginationProps { page: number; total: number; pageSize: number; path: string; params: Record<string, string | undefined> }

export async function Pagination({ page, total, pageSize, path, params }: PaginationProps) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const { t } = await getServerTranslations();
  const href = (target: number) => {
    const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])));
    query.set("page", String(target));
    return `${path}?${query}`;
  };
  return (
    <nav aria-label={t("servicesModule.pages")} className="flex items-center justify-between gap-4">
      {page > 1 ? <Link href={href(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
      <p className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</p>
      {page < pages ? <Link href={href(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
    </nav>
  );
}

export const pageNumber = (raw: unknown) => Math.max(1, Math.min(500, Number.parseInt(String(raw ?? "1"), 10) || 1));
