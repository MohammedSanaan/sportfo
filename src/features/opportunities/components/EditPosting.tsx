import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";
import { isEditable, managePath, type PostingKind } from "../posting";
import { isUuid, POSTING_ROLES } from "../roles";
import { PostingForm } from "./PostingForm";

/** New listing when there is no id, otherwise edit. */
export async function EditPosting({ kind, orgSlug, id }: { kind: PostingKind; orgSlug: string; id?: string }) {
  if (id && !isUuid(id)) notFound();
  const { org, supabase } = await requireOrg(orgSlug, POSTING_ROLES[kind]);
  const { t } = await getServerTranslations();
  const { data: posting, error } = id
    ? await supabase.from("postings").select("*").eq("id", id).eq("org_id", org.id).eq("kind", kind).maybeSingle()
    : { data: null, error: null };
  if (error) throw new Error(`Loading listing failed: ${error.message}`);
  if (id && !posting) notFound();
  if (posting && !isEditable(posting.status)) redirect(managePath(org.slug, kind, posting.id));
  const strings = kind === "job" ? "jobsModule" : "opportunitiesModule";
  const canSubmit = org.verification_status === "verified";
  return (
    <>
      <PageHeader
        title={t(`${strings}.form.${posting ? "editTitle" : "newTitle"}`)}
        back={posting ? { href: managePath(org.slug, kind, posting.id), label: posting.title } : { href: managePath(org.slug, kind), label: t(`${strings}.manage.back`) }}
      />
      {!canSubmit && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("opportunitiesModule.manage.unverified")}</p>}
      <div className="max-w-3xl">
        <PostingForm key={posting?.updated_at ?? "new"} kind={kind} orgId={org.id} orgSlug={org.slug} canSubmit={canSubmit} today={todayInIndia()} posting={posting ?? undefined} />
      </div>
    </>
  );
}
