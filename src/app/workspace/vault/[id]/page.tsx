import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { ActionButton } from "@/features/member-profile/components/ActionButton";
import { DocumentDetailsForm, ShareDialog } from "@/features/member-profile/components/DocumentForms";
import { deleteDocumentAction, revokeShareAction } from "@/features/member-profile/vault-actions";
import { formatBytes, shareState } from "@/features/member-profile/vault-file";
import { isUnderReview } from "@/features/member-profile/vault-queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Document | SportFo" };

const SIGNED_URL_SECONDS = 120;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function DocumentPage({ params }: PageProps<"/workspace/vault/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { user, supabase } = await requireUser(`/workspace/vault/${id}`);
  const { t, locale } = await getServerTranslations();
  const v = (key: string, vars?: Record<string, string>) => t(`profileModule.vault.${key}`, vars);
  const { data: document } = await supabase.from("member_documents").select("*").eq("id", id).maybeSingle();
  if (!document) notFound();
  const isOwner = document.user_id === user.id;

  const [signed, sharesResult, underReview] = await Promise.all([
    supabase.storage.from("member-documents").createSignedUrl(document.path, SIGNED_URL_SECONDS),
    supabase.from("document_shares").select("*, organisations(name)").eq("document_id", id).order("created_at", { ascending: false }),
    isOwner ? isUnderReview(supabase, user.id, document.path) : false,
  ]);
  if (signed.error) console.error("createSignedUrl failed:", signed.error);
  if (sharesResult.error) console.error("document shares failed:", sharesResult.error);
  const shares = sharesResult.data ?? [];
  const cards = await getMemberCards(supabase, [document.user_id, ...shares.map((share) => share.grantee_user_id)]);
  const named = shares.map((share) => ({
    ...share, state: shareState(share),
    name: share.grantee_user_id ? (cards.get(share.grantee_user_id)?.displayName ?? v("someone")) : (share.organisations?.name ?? v("organisation")),
  }));
  const current = named.filter((share) => share.state === "active");
  const past = named.filter((share) => share.state !== "active");
  const isPdf = document.mime_type === "application/pdf";

  return (
    <>
      <PageHeader
        back={{ href: isOwner ? "/workspace/vault" : "/workspace/vault?tab=shared", label: v("back") }}
        title={document.title}
        description={[v(`categories.${document.category}`), formatBytes(document.size_bytes), isOwner ? v("added", { date: formatDate(document.created_at, locale) }) : v("sharedBy", { name: cards.get(document.user_id)?.displayName ?? v("someone") })].join(" · ")}
        actions={isOwner && <ShareDialog id={id} />}
      />
      <div className="grid items-start gap-7 xl:grid-cols-[1fr_22rem]">
        <Panel title={v("preview")} action={
          <div className="flex flex-wrap gap-2.5">
            <a href={`/workspace/vault/${id}/open`} target="_blank" rel="noopener" className={buttonClass("secondary")}>{v("openFull")}</a>
            <a href={`/workspace/vault/${id}/open?download=1`} className={buttonClass("secondary")}>{t("profileModule.download")}</a>
          </div>
        }>
          <div className="overflow-hidden rounded-xl bg-surface-muted">
            {!signed.data ? (
              <p className="px-5 py-16 text-center text-sm text-ink-600">{v("previewUnavailable")}</p>
            ) : isPdf ? (
              <iframe src={signed.data.signedUrl} title={v("previewAlt", { title: document.title })} className="h-[70dvh] w-full border-0" />
            ) : (
              // A short-lived signed link: next/image would cache a private file.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signed.data.signedUrl} alt={v("previewAlt", { title: document.title })} className="mx-auto max-h-[70dvh] object-contain" />
            )}
          </div>
        </Panel>
        {isOwner ? (
          <div className="flex flex-col gap-7">
            <Panel title={v("accessTitle")} description={current.length ? v("accessDescription") : undefined}>
              {underReview && <p className="mb-4 text-sm leading-relaxed text-ink-600">{v("reviewAccess")}</p>}
              {current.length === 0 && !underReview && <p className="text-sm text-ink-600">{v("onlyYou")}</p>}
              <ul className="divide-y divide-border-default">
                {current.map((share) => (
                  <li key={share.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                    <p className="font-medium break-words text-ink-900">{share.name}</p>
                    <p className="text-sm break-words text-ink-600">{share.context}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-ink-500">{share.expires_at ? v("until", { date: formatDate(new Date(Date.parse(share.expires_at) - 1000).toISOString(), locale) }) : v("noEnd")}</p>
                      <ActionButton action={revokeShareAction} fields={{ id: share.id }} variant="quiet" className="-mr-5 text-red-700 hover:bg-red-50" confirm={v("revokeConfirm", { name: share.name })}>{v("revoke")}</ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
              {past.length > 0 && (
                <details className="mt-4 border-t border-border-default pt-2">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-700">{v("pastAccess")}</summary>
                  <ul className="flex flex-col gap-3 pb-1">
                    {past.map((share) => (
                      <li key={share.id} className="text-sm break-words text-ink-600">
                        <span className="font-medium text-ink-800">{share.name}</span> · {share.context}
                        <span className="block text-ink-500">{v("endedOn", { date: formatDate(share.revoked_at ?? share.expires_at, locale) })}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Panel>
            <Panel title={v("detailsTitle")}><DocumentDetailsForm key={document.updated_at} id={id} title={document.title} category={document.category} /></Panel>
            <Panel title={v("deleteTitle")} description={underReview ? v("deleteBlocked") : v("deleteDescription")}>
              {underReview
                ? <Link href="/workspace/verification" className={buttonClass("secondary")}>{v("viewVerification")}</Link>
                : <ActionButton action={deleteDocumentAction} fields={{ id }} variant="danger" confirm={v("deleteConfirm")}>{t("profileModule.delete")}</ActionButton>}
            </Panel>
          </div>
        ) : current.length > 0 && (
          <Panel title={v("sharedReason")}>
            <ul className="flex flex-col gap-3">
              {current.map((share) => (
                <li key={share.id} className="text-sm leading-relaxed break-words text-ink-700">
                  {share.context}
                  <span className="block text-ink-500">{share.expires_at ? v("until", { date: formatDate(new Date(Date.parse(share.expires_at) - 1000).toISOString(), locale) }) : v("noEnd")}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
