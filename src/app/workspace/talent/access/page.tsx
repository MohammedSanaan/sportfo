import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AccessForm } from "@/features/talent/components/AccessForm";
import { ScoutTabs } from "@/features/talent/components/Tabs";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Scout and assessor access | SportFo" };

const OPEN = ["submitted", "under_review", "clarification"];

export default async function TalentAccessPage() {
  const { user, access, supabase } = await requireUser("/workspace/talent/access");
  const { t, m, locale } = await getTalentStrings();
  const [applications, documents] = await Promise.all([
    supabase.from("talent_access_applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("member_documents").select("path, title").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  for (const { error } of [applications, documents]) if (error) console.error("load talent access failed:", error);
  const pending = new Set((applications.data ?? []).filter((item) => OPEN.includes(item.status)).map((item) => item.role));
  const roles = (["scout", "assessor"] as const).filter((role) => !pending.has(role));
  return (
    <>
      <PageHeader title={m("access.title")} description={m("access.description")} />
      <ScoutTabs active="access" access={access} m={m} />
      <div className="flex max-w-3xl flex-col gap-6">
        {(applications.data?.length ?? 0) > 0 && (
          <Panel title={m("access.yours")}>
            <ul className="divide-y divide-border-default border-t border-border-default">
              {applications.data?.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 last:pb-0">
                  <div><p className="text-[15px] font-medium text-ink-900">{m(`access.roles.${item.role}`)} · {item.sports.join(", ")}</p>
                    <p className="text-sm text-ink-500">{item.status === "verified" && item.valid_until ? m("access.validUntil", { date: formatDate(item.valid_until, locale) }) : m("access.appliedOn", { date: formatDate(item.created_at, locale) })}</p></div>
                  <StatusPill status={item.status} label={t(`workspace.status.${item.status}`)} />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {access.is_minor ? <Panel><p className="text-[15px] text-ink-600">{m("access.adultsOnly")}</p></Panel>
          : roles.length > 0 && <Panel title={m("access.apply")} description={m("access.applyHint")}><AccessForm roles={[...roles]} documents={documents.data ?? []} /></Panel>}
      </div>
    </>
  );
}
