import Link from "next/link";
import { getServerTranslations } from "@/i18n/server";
import { buttonClass } from "@/components/workspace/button-class";

interface PaginationProps {
  page: number;
  total: number;
  pageSize: number;
  /** Current filters, kept on every link. */
  query: Record<string, string | undefined>;
  path: string;
}

export async function Pagination({ page, total, pageSize, query, path }: PaginationProps) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const { t } = await getServerTranslations();
  const href = (target: number) => {
    const params = new URLSearchParams(Object.entries(query).filter((pair): pair is [string, string] => Boolean(pair[1])));
    if (target > 1) params.set("page", String(target));
    return params.size > 0 ? `${path}?${params}` : path;
  };
  return (
    <nav aria-label={t("eventsModule.common.pagination")} className="flex items-center justify-between gap-4">
      {page > 1 ? <Link href={href(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
      <p className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</p>
      {page < pages ? <Link href={href(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
    </nav>
  );
}
