import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, BriefcaseMedical, Inbox } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { CredentialForm } from "@/features/services/components/CredentialForm";
import { Pagination, pageNumber } from "@/features/services/components/Pagination";
import { StatusForm } from "@/features/services/components/StatusForm";
import { priceLabel, requestStatus } from "@/features/services/labels";
import { PROVIDER_TYPES } from "@/features/services/options";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Services | SportFo" };

const PAGE_SIZE = 20;
const LIST = "divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface";
type Tab = "listings" | "inbox" | "credentials" | "sent";

export default async function WorkspaceServicesPage({ searchParams }: PageProps<"/workspace/services">) {
  const { user, access, supabase } = await requireUser("/workspace/services");
  const params = await searchParams;
  const { t } = await getServerTranslations();
  const isProvider = !access.is_minor && access.registrations.some((type) => PROVIDER_TYPES.includes(type));
  const tabs: Tab[] = isProvider ? ["listings", "inbox", "credentials", "sent"] : ["sent"];
  const tab = tabs.find((item) => item === params.tab) ?? tabs[0];
  const { count: waiting } = isProvider
    ? await supabase.from("service_requests").select("id", { count: "exact", head: true }).eq("provider_id", user.id).eq("status", "new")
    : { count: 0 };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t(isProvider ? "servicesModule.workspace.title" : "servicesModule.workspace.clientTitle")}
        description={t(isProvider ? "servicesModule.workspace.description" : "servicesModule.workspace.clientDescription")}
        actions={isProvider
          ? tab === "listings" && <Link href="/workspace/services/new" className={buttonClass("primary")}>{t("servicesModule.listings.new")}</Link>
          : <Link href="/services" className={buttonClass("primary")}>{t("servicesModule.workspace.find")}</Link>}
      />
      {tabs.length > 1 && (
        <TabLinks label={t("servicesModule.workspace.tabs")} tabs={tabs.map((item) => ({
          href: item === "listings" ? "/workspace/services" : `/workspace/services?tab=${item}`,
          label: t(`servicesModule.workspace.${item}`), active: item === tab, count: item === "inbox" ? (waiting ?? 0) : undefined,
        }))} />
      )}
      {tab === "listings" && <Listings userId={user.id} />}
      {tab === "credentials" && <Credentials userId={user.id} />}
      {(tab === "inbox" || tab === "sent") && <Requests userId={user.id} side={tab} page={pageNumber(params.page)} />}
    </div>
  );
}

async function Listings({ userId }: { userId: string }) {
  const { supabase } = await requireUser("/workspace/services");
  const { t } = await getServerTranslations();
  const { data, error } = await supabase.from("service_listings").select("*").eq("provider_id", userId).order("created_at", { ascending: false }).limit(100);
  if (error) return <LoadError error={error} />;
  if (data.length === 0) {
    return <EmptyState icon={BriefcaseMedical} title={t("servicesModule.listings.empty")} description={t("servicesModule.listings.emptyHelp")}
      action={<Link href="/workspace/services/new" className={buttonClass("primary")}>{t("servicesModule.listings.new")}</Link>} />;
  }
  return (
    <ul className={LIST}>
      {data.map((listing) => (
        <li key={listing.id} className="flex flex-col gap-4 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href={`/services/${listing.slug}`} className="font-semibold break-words text-ink-900 hover:text-brand-700">{listing.title}</Link>
              <StatusPill status={listing.status} label={t(`workspace.status.${listing.status}`)} />
            </div>
            <p className="mt-1 text-sm text-ink-500">{t(`servicesModule.categories.${listing.category}`)} · {priceLabel(t, listing.price_inr, listing.price_unit)}</p>
            {listing.review_note && ["rejected", "archived"].includes(listing.status) && (
              <p className="mt-2 text-sm text-ink-700">{t("servicesModule.listings.reviewNote", { note: listing.review_note })}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {!["in_review", "archived"].includes(listing.status) && <Link href={`/workspace/services/${listing.id}/edit`} className={buttonClass("secondary")}>{t("servicesModule.listings.edit")}</Link>}
            <StatusForm id={listing.id} status={listing.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Credentials({ userId }: { userId: string }) {
  const { supabase } = await requireUser("/workspace/services");
  const { t, locale } = await getServerTranslations();
  const [credentials, documents] = await Promise.all([
    supabase.from("service_credentials").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("member_documents").select("id, title").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
  ]);
  if (credentials.error) return <LoadError error={credentials.error} />;
  if (documents.error) console.error("Loading documents failed:", documents.error);
  const files = documents.data ?? [];
  if (credentials.data.length === 0) {
    return <EmptyState icon={BadgeCheck} title={t("servicesModule.credentials.empty")} description={t("servicesModule.credentials.emptyHelp")} action={<CredentialForm documents={files} />} />;
  }
  const today = todayInIndia();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm leading-relaxed text-ink-500">{t("servicesModule.credentials.intro")}</p>
        <CredentialForm documents={files} />
      </div>
      <ul className={LIST}>
        {credentials.data.map((credential) => {
          const status = credential.status === "verified" && credential.verified_until && credential.verified_until < today ? "expired" : credential.status;
          return (
            <li key={credential.id} className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900">{credential.qualification}</p>
                <p className="mt-0.5 text-sm text-ink-500">{[credential.issuer, credential.issued_year].filter(Boolean).join(", ")}</p>
                {status === "verified" && credential.verified_until && <p className="mt-1 text-sm text-ink-500">{t("servicesModule.credentials.until", { date: formatDate(credential.verified_until, locale) })}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={status} label={t(`workspace.status.${status}`)} />
                {status === "clarification" && <Link href="/workspace/verification" className={buttonClass("secondary")}>{t("servicesModule.credentials.answer")}</Link>}
                {["rejected", "expired", "withdrawn"].includes(status) && <CredentialForm credential={credential} documents={files} variant="secondary" />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

async function Requests({ userId, side, page }: { userId: string; side: "inbox" | "sent"; page: number }) {
  const { supabase } = await requireUser("/workspace/services");
  const { t, locale } = await getServerTranslations();
  let query = supabase.from("service_requests").select("id, listing_title, client_id, provider_id, status, outcome, starts_at, preferred_start, created_at", { count: "exact" });
  if (side === "inbox") query = query.eq("provider_id", userId);
  else {
    // A guardian also follows what was requested for, or by, their child.
    const { data: links } = await supabase.from("guardian_links").select("child_user_id").eq("guardian_user_id", userId).eq("status", "verified");
    query = query.in("client_id", [userId, ...(links ?? []).map((link) => link.child_user_id)]);
  }
  const { data, error, count } = await query.order("updated_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) return <LoadError error={error} />;
  if (data.length === 0) {
    return <EmptyState icon={Inbox} title={t(`servicesModule.workspace.${side}Empty`)} description={t(`servicesModule.workspace.${side}EmptyHelp`)}
      action={side === "sent" && <Link href="/services" className={buttonClass("secondary")}>{t("servicesModule.workspace.find")}</Link>} />;
  }
  const cards = await getMemberCards(supabase, data.flatMap((request) => [request.client_id, request.provider_id]));
  return (
    <div className="flex flex-col gap-4">
      <ul className={LIST}>
        {data.map((request) => {
          const status = requestStatus(t, request);
          const other = cards.get(side === "inbox" ? request.client_id : request.provider_id)?.displayName ?? "";
          const child = side === "sent" && request.client_id !== userId ? cards.get(request.client_id)?.displayName : null;
          return (
            <li key={request.id} className="relative flex flex-col gap-2 px-5 py-4 hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
              <div className="min-w-0">
                <Link href={`/workspace/services/requests/${request.id}`} className="font-semibold break-words text-ink-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{request.listing_title}</Link>
                <p className="mt-0.5 text-sm text-ink-500">
                  {child ? t("servicesModule.workspace.forChild", { provider: other, child }) : other}
                  {" · "}
                  {request.starts_at ? formatDateTime(request.starts_at, locale) : t("servicesModule.workspace.sentOn", { date: formatDate(request.created_at, locale) })}
                </p>
              </div>
              <StatusPill status={status.status} label={status.label} />
            </li>
          );
        })}
      </ul>
      <Pagination page={page} total={count ?? 0} pageSize={PAGE_SIZE} path="/workspace/services" params={{ tab: side }} />
    </div>
  );
}

async function LoadError({ error }: { error: unknown }) {
  console.error("Loading services failed:", error);
  const { t } = await getServerTranslations();
  return <EmptyState icon={BriefcaseMedical} title={t("servicesModule.loadError")} description={t("servicesModule.loadErrorHelp")} />;
}
