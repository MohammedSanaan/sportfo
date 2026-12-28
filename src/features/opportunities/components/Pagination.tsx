import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

interface PaginationProps { page: number; pageCount: number; hrefFor: (page: number) => string }

export async function Pagination({ page, pageCount, hrefFor }: PaginationProps) {
  if (pageCount <= 1) return null;
  const { t } = await getServerTranslations();
  return (
    <nav aria-label={t("opportunitiesModule.list.pages")} className="flex items-center justify-between gap-3">
      {page > 1 ? <Link href={hrefFor(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
      <p className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pageCount })}</p>
      {page < pageCount ? <Link href={hrefFor(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
    </nav>
  );
}
