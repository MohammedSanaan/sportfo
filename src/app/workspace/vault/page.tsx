import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Image as ImageIcon, Share2 } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { ProgressBar } from "@/features/member-profile/components/ProgressBar";
import { VaultUploader } from "@/features/member-profile/components/VaultUploader";
import { formatBytes, shareState, VAULT_CATEGORIES } from "@/features/member-profile/vault-file";
import { getPathsUnderReview } from "@/features/member-profile/vault-queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Documents | SportFo" };

const PAGE_SIZE = 20;

export default async function VaultPage({ searchParams }: PageProps<"/workspace/vault">) {
  const { user, access, supabase } = await requireUser("/workspace/vault");
  const { t, locale } = await getServerTranslations();
  const v = (key: string, vars?: Record<string, string | number>) => t(`profileModule.vault.${key}`, vars);
  const params = await searchParams;
  const single = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");
  const shared = params.tab === "shared";
  const query = single(params.q).slice(0, 80);
  const category = VAULT_CATEGORIES.find((value) => value === params.category);
  const page = Math.max(1, Number(params.page) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const tabs = (
    <TabLinks label={v("tabs")} tabs={[
      { href: "/workspace/vault", label: v("tabMine"), active: !shared },
      { href: "/workspace/vault?tab=shared", label: v("tabShared"), active: shared },
    ]} />
  );
  const pagination = (count: number) => {
    const pages = Math.ceil(count / PAGE_SIZE);
    const href = (next: number) => `/workspace/vault?${new URLSearchParams({ ...(shared && { tab: "shared" }), ...(query && { q: query }), ...(category && { category }), page: String(next) })}`;
    return pages > 1 && (
      <nav className="flex items-center justify-between gap-4">
        {page > 1 ? <Link href={href(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
        <span className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</span>
        {page < pages ? <Link href={href(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
      </nav>
    );
  };
  const row = "relative flex items-center gap-4 p-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-muted sm:px-6";
  const link = "font-semibold break-words text-ink-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset";
  const list = "divide-y divide-border-default rounded-2xl border border-border-default bg-surface";

  if (shared) {
    const orgIds = access.organisations.filter((org) => ["owner", "admin", "recruiter", "organiser"].includes(org.role)).map((org) => org.id);
    const { data, count, error } = await supabase.from("document_shares")
      .select("id, context, expires_at, grantee_org_id, created_at, member_documents!inner(id, title, category, user_id)", { count: "exact" })
      .or([`grantee_user_id.eq.${user.id}`, ...(orgIds.length ? [`grantee_org_id.in.(${orgIds.join(",")})`] : [])].join(","))
      .neq("member_documents.user_id", user.id).is("revoked_at", null).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
    if (error) console.error("shared documents failed:", error);
    const owners = await getMemberCards(supabase, (data ?? []).map((share) => share.member_documents.user_id));
    return (
      <>
        <PageHeader title={v("title")} description={v("description")} />
        {tabs}
        {error ? <Panel><p className="text-sm text-ink-600">{t("profileModule.loadError")}</p></Panel>
          : !data?.length ? <EmptyState icon={Share2} title={v("emptyShared")} description={v("emptySharedDescription")} />
          : (
            <ul className={list}>
              {data.map((share) => {
                const org = access.organisations.find((item) => item.id === share.grantee_org_id);
                return (
                  <li key={share.id} className={row}>
                    <div className="min-w-0 flex-1">
                      <Link href={`/workspace/vault/${share.member_documents.id}`} className={link}>{share.member_documents.title}</Link>
                      <p className="mt-0.5 text-sm break-words text-ink-600">{share.context}</p>
                      <p className="mt-0.5 text-sm text-ink-500">
                        {[v("sharedBy", { name: owners.get(share.member_documents.user_id)?.displayName ?? v("someone") }), org && v("sharedVia", { name: org.name }),
                          share.expires_at ? v("until", { date: formatDate(share.expires_at, locale) }) : v("noEnd")].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        {pagination(count ?? 0)}
      </>
    );
  }

  let documentsQuery = supabase.from("member_documents").select("*, document_shares(revoked_at, expires_at)", { count: "exact" }).eq("user_id", user.id);
  if (query) documentsQuery = documentsQuery.ilike("title", `%${query.replace(/[%_\\]/g, "\\$&")}%`);
  if (category) documentsQuery = documentsQuery.eq("category", category);
  const [documents, sizes, quota, underReview] = await Promise.all([
    documentsQuery.order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1),
    supabase.from("member_documents").select("size_bytes").eq("user_id", user.id),
    supabase.from("app_settings").select("value").eq("key", "vault_quota_mb").maybeSingle(),
    getPathsUnderReview(supabase, user.id),
  ]);
  if (documents.error) console.error("vault failed:", documents.error);
  const used = (sizes.data ?? []).reduce((sum, item) => sum + item.size_bytes, 0);
  const total = (Number(quota.data?.value) || 200) * 1024 * 1024;
  const hasAny = Boolean(sizes.data?.length);

  return (
    <>
      <PageHeader title={v("title")} description={v("description")} />
      {tabs}
      <VaultUploader userId={user.id} />
      {hasAny && (
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <form className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:max-w-64 sm:flex-1"><Input id="q" name="q" type="search" defaultValue={query} label={v("searchLabel")} /></div>
            <div className="sm:w-48">
              <Select id="category" name="category" defaultValue={category ?? "all"} label={v("category")} options={[{ value: "all", label: v("allCategories") }, ...VAULT_CATEGORIES.map((value) => ({ value, label: v(`categories.${value}`) }))]} />
            </div>
            <button className={buttonClass("secondary", "sm:mb-0.5")}>{t("workspace.filter")}</button>
          </form>
          <div className="w-full md:w-48">
            <p className="mb-2 text-sm text-ink-600">{v("usage", { used: formatBytes(used), total: formatBytes(total) })}</p>
            <ProgressBar value={Math.min(100, Math.round((used / total) * 100))} label={v("usage", { used: formatBytes(used), total: formatBytes(total) })} />
          </div>
        </div>
      )}
      {documents.error ? <Panel><p className="text-sm text-ink-600">{t("profileModule.loadError")}</p></Panel>
        : !documents.data?.length ? (
          hasAny
            ? <EmptyState icon={FileText} title={v("emptyFiltered")} description={v("emptyFilteredDescription")} action={<Link href="/workspace/vault" className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link>} />
            : <EmptyState icon={FileText} title={v("empty")} description={v("emptyDescription")} />
        ) : (
          <ul className={list}>
            {documents.data.map((document) => {
              const shares = document.document_shares.filter((share) => shareState(share) === "active").length;
              const Icon = document.mime_type === "application/pdf" ? FileText : ImageIcon;
              return (
                <li key={document.id} className={row}>
                  <Icon aria-hidden className="hidden h-5 w-5 shrink-0 text-ink-500 sm:block" strokeWidth={1.8} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/workspace/vault/${document.id}`} className={link}>{document.title}</Link>
                    <p className="mt-0.5 text-sm text-ink-500">{[v(`categories.${document.category}`), formatBytes(document.size_bytes), v("added", { date: formatDate(document.created_at, locale) })].join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 text-sm text-ink-600">
                    {underReview.has(document.path) && <StatusPill status="under_review" label={v("underReview")} />}
                    {shares > 0 && <span>{shares === 1 ? v("sharedCountOne") : v("sharedCount", { count: shares })}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      {pagination(documents.count ?? 0)}
    </>
  );
}
