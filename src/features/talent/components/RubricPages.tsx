import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { formatDate } from "@/lib/format-date";
import { archiveRubricAction } from "../actions";
import { readCriteria } from "../rubric";
import { getTalentStrings } from "../strings-server";
import { RubricEditor } from "./RubricEditor";

// Shared by individual scouts and organisations, which differ only in who
// owns the rubric and where the pages live.
interface RubricScope { supabase: SupabaseClient<Database>; userId: string; org?: { id: string; slug: string }; basePath: string; canManage: boolean }

export async function RubricList({ supabase, userId, org, basePath, canManage }: RubricScope) {
  const { t, m } = await getTalentStrings();
  let query = supabase.from("talent_rubrics").select("id, name, sport, status, talent_rubric_versions(version)").order("status").order("name").limit(200);
  query = org ? query.eq("org_id", org.id) : query.eq("owner_id", userId);
  const { data, error } = await query;
  if (error) { console.error("load rubrics failed:", error); return <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p>; }
  const create = canManage ? <Link href={`${basePath}/new`} className={buttonClass()}>{m("rubric.create")}</Link> : undefined;
  if (!data.length) return <EmptyState icon={ClipboardList} title={m("rubric.empty")} description={m("rubric.emptyHint")} action={create} />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4"><p className="max-w-xl text-sm leading-relaxed text-ink-500">{m("rubric.listHint")}</p>{create}</div>
      <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
        {data.map((rubric) => (
          <li key={rubric.id}>
            <Link href={`${basePath}/${rubric.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
              <span><span className="block text-[15px] font-semibold text-ink-900">{rubric.name}</span><span className="text-sm text-ink-500">{rubric.sport} · {m("rubric.version", { version: Math.max(...rubric.talent_rubric_versions.map((item) => item.version)) })}</span></span>
              {rubric.status === "archived" && <StatusPill status="archived" label={t("workspace.status.archived")} />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export async function NewRubric({ org, basePath }: Pick<RubricScope, "org" | "basePath">) {
  const { m } = await getTalentStrings();
  return (
    <>
      <PageHeader title={m("rubric.create")} description={m("rubric.createHint")} back={{ href: basePath, label: m("tabs.rubrics") }} />
      <Panel className="max-w-3xl"><RubricEditor orgId={org?.id} orgSlug={org?.slug} /></Panel>
    </>
  );
}

export async function RubricDetail({ supabase, userId, org, basePath, canManage, rubricId, version, edit }: RubricScope & { rubricId: string; version?: string; edit: boolean }) {
  if (!/^[0-9a-f-]{36}$/i.test(rubricId)) notFound();
  const { m, locale } = await getTalentStrings();
  let query = supabase.from("talent_rubrics").select("*, talent_rubric_versions(id, version, criteria, created_at)").eq("id", rubricId);
  query = org ? query.eq("org_id", org.id) : query.eq("owner_id", userId);
  const { data: rubric, error } = await query.maybeSingle();
  if (error) throw new Error(`Loading rubric failed: ${error.message}`);
  if (!rubric) notFound();
  const versions = [...rubric.talent_rubric_versions].sort((a, b) => b.version - a.version);
  const shown = versions.find((item) => String(item.version) === version) ?? versions[0];
  const criteria = readCriteria(shown.criteria);
  const editing = edit && canManage && rubric.status === "active";
  const path = `${basePath}/${rubric.id}`;
  return (
    <>
      <PageHeader title={rubric.name} description={rubric.description ?? undefined} back={editing ? { href: path, label: rubric.name } : { href: basePath, label: m("tabs.rubrics") }}
        actions={!editing && canManage ? <>
          <ActionForm action={archiveRubricAction}>
            <input type="hidden" name="rubricId" value={rubric.id} />
            <SubmitButton variant="secondary" name="archive" value={String(rubric.status === "active")}>{m(rubric.status === "active" ? "rubric.archive" : "rubric.restore")}</SubmitButton>
          </ActionForm>
          {rubric.status === "active" && <Link href={`${path}?edit=1`} className={buttonClass()}>{m("rubric.edit")}</Link>}
        </> : undefined} />
      {editing ? (
        <Panel className="max-w-3xl" title={m("rubric.edit")} description={m("rubric.editHint")}>
          <RubricEditor orgId={org?.id} orgSlug={org?.slug} rubric={{ id: rubric.id, name: rubric.name, sport: rubric.sport, description: rubric.description, criteria: readCriteria(versions[0].criteria) }} />
        </Panel>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <Panel title={m("rubric.version", { version: shown.version })} description={rubric.sport}>
            <ol className="divide-y divide-border-default border-t border-border-default">
              {criteria.map((criterion) => (
                <li key={criterion.key} className="py-5 last:pb-0">
                  <h3 className="text-base font-semibold text-ink-900">{criterion.name}</h3>
                  {criterion.description && <p className="mt-0.5 text-sm text-ink-500">{criterion.description}</p>}
                  <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[9rem_1fr]">
                    {criterion.levels.map((level, index) => (
                      <div key={index} className="contents"><dt className="text-sm font-medium text-ink-800">{level.label}</dt><dd className="text-sm leading-relaxed text-ink-600 max-sm:-mt-1.5 max-sm:mb-1">{level.description}</dd></div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title={m("rubric.versions")} description={m("rubric.versionsHint")}>
            <ul className="-mx-2">
              {versions.map((item) => (
                <li key={item.id}><Link aria-current={item.id === shown.id ? "page" : undefined} href={`${path}?version=${item.version}`} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm font-medium text-ink-800 hover:bg-surface-muted aria-[current=page]:text-brand-700">{m("rubric.version", { version: item.version })}<span className="font-normal text-ink-500">{formatDate(item.created_at, locale)}</span></Link></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
