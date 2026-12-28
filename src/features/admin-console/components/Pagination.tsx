import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";
import { buildHref, PAGE_SIZE } from "../query";

export async function Pagination({ page, total, path, params }: { page: number; total: number; path: string; params: Record<string, string | undefined> }) {
  const { t } = await getServerTranslations();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1 && page === 1) return null;
  return (
    <nav aria-label={t("adminModule.pagination")} className="flex items-center justify-between gap-3">
      {page > 1 ? <Link href={buildHref(path, { ...params, page: page > 2 ? page - 1 : undefined })} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
      <p className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</p>
      {page < pages ? <Link href={buildHref(path, { ...params, page: page + 1 })} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
    </nav>
  );
}
