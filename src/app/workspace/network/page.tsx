import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { TabLinks } from "@/components/workspace/TabLinks";
import { isUuid } from "@/features/messages/is-uuid";
import { hydratePosts, isFeedOn, POST_KINDS } from "@/features/network/data";
import { PostCard } from "@/features/network/PostCard";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Community feed | SportFo" };

const PAGE_SIZE = 20;
const PATH = "/workspace/network";
const SCOPES = ["all", "following", "mine"] as const;

function hrefFor(filters: Record<string, string | undefined>) {
  const params = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return params.size > 0 ? `${PATH}?${params}` : PATH;
}

export default async function NetworkPage({ searchParams }: PageProps<"/workspace/network">) {
  const query = await searchParams;
  const { user, supabase } = await requireUser(PATH);
  const { t } = await getServerTranslations();
  if (!(await isFeedOn(supabase))) {
    return (
      <>
        <PageHeader title={t("networkModule.title")} />
        <EmptyState icon={Newspaper} title={t("networkModule.off")} description={t("networkModule.offDescription")} />
      </>
    );
  }

  const scope = SCOPES.find((s) => s === query.show) ?? "all";
  const show = scope === "all" ? undefined : scope;
  const kind = POST_KINDS.find((k) => k === query.kind);
  const before = typeof query.before === "string" && !Number.isNaN(Date.parse(query.before)) ? query.before : undefined;
  const beforeId = isUuid(query.beforeId) ? query.beforeId : undefined;
  const orgSlug = typeof query.org === "string" ? query.org : undefined;
  const { data: org } = orgSlug ? await supabase.from("organisations").select("id, name, slug").eq("slug", orgSlug).maybeSingle() : { data: null };

  const { data, error } = await supabase.rpc("get_feed", {
    p_scope: scope, p_kind: kind, p_org: org?.id, p_before: before, p_before_id: beforeId, p_limit: PAGE_SIZE + 1,
  });
  if (error) console.error("get_feed failed:", error);
  const posts = await hydratePosts(supabase, user.id, (data ?? []).slice(0, PAGE_SIZE));
  const last = posts.at(-1);
  const filters = { show, kind, org: org?.slug };

  return (
    <>
      <PageHeader
        title={org ? t("networkModule.postsBy", { name: org.name }) : t("networkModule.title")}
        description={org ? undefined : t("networkModule.description")}
        back={org ? { href: PATH, label: t("networkModule.allPosts") } : undefined}
        actions={!org && (
          <>
            <Link href={`${PATH}/following`} className={buttonClass("secondary")}>{t("networkModule.manageFollowing")}</Link>
            <Link href={`${PATH}/new`} className={buttonClass()}>{t("networkModule.write")}</Link>
          </>
        )}
      />
      {!org && (
        <TabLinks
          label={t("networkModule.tabs.label")}
          tabs={SCOPES.map((value) => ({ href: hrefFor({ show: value === "all" ? undefined : value, kind }), label: t(`networkModule.tabs.${value}`), active: scope === value }))}
        />
      )}
      <form action={PATH} className="flex flex-wrap items-end gap-2.5">
        {show && <input type="hidden" name="show" value={show} />}
        {org && <input type="hidden" name="org" value={org.slug} />}
        <div className="min-w-0 flex-1 sm:max-w-56">
          <Select
            key={kind ?? "any"}
            id="kind"
            name="kind"
            defaultValue={kind ?? "any"}
            label={t("networkModule.filter.kind")}
            options={[{ value: "any", label: t("networkModule.filter.any") }, ...POST_KINDS.map((value) => ({ value, label: t(`networkModule.kinds.${value}`) }))]}
          />
        </div>
        <button type="submit" className={buttonClass("secondary", "h-12")}>{t("workspace.filter")}</button>
      </form>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("networkModule.loadFailed")}</p>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={t(`networkModule.empty.${kind ? "filtered" : scope}`)}
          description={kind ? undefined : t(`networkModule.empty.${scope}Description`)}
          action={kind
            ? <Link href={hrefFor({ show, org: org?.slug })} className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link>
            : scope === "following" && <Link href="/organisations" className={buttonClass("secondary")}>{t("networkModule.empty.organisations")}</Link>}
        />
      ) : (
        <div className="flex max-w-2xl flex-col gap-5">{posts.map((post) => <PostCard key={post.id} post={post} />)}</div>
      )}
      {(before || (data?.length ?? 0) > PAGE_SIZE) && (
        <nav aria-label={t("networkModule.title")} className="flex gap-2.5">
          {before && <Link href={hrefFor(filters)} className={buttonClass("secondary")}>{t("networkModule.newest")}</Link>}
          {(data?.length ?? 0) > PAGE_SIZE && <Link href={hrefFor({ ...filters, before: last?.createdAt, beforeId: last?.id })} className={buttonClass("secondary")}>{t("networkModule.older")}</Link>}
        </nav>
      )}
    </>
  );
}
