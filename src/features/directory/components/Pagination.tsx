import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";
import { hrefWith } from "../params";

interface PaginationProps { path: string; filters?: Record<string, string>; page: number; totalPages: number }

export async function Pagination({ path, filters = {}, page, totalPages }: PaginationProps) {
  if (totalPages <= 1) return null;
  const { t } = await getServerTranslations();
  return (
    <nav aria-label={t("organisationsModule.directory.pages")} className="flex items-center justify-center gap-4">
      {page > 1 && <Link rel="prev" href={hrefWith(path, filters, page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link>}
      <span className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: totalPages })}</span>
      {page < totalPages && <Link rel="next" href={hrefWith(path, filters, page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link>}
    </nav>
  );
}
