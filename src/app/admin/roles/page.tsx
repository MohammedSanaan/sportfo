import type { Metadata } from "next";
import { Panel } from "@/components/workspace/Panel";
import { PageHeader } from "@/components/workspace/PageHeader";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar, FilterInput } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { GrantRoleDialog, RoleChip } from "@/features/admin-console/components/RoleDialogs";
import { requireStaff } from "@/features/admin-console/guard";
import { param } from "@/features/admin-console/query";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Roles | SportFo" };

interface Person { user_id: string; sportfo_id: string; display_name: string; is_admin: boolean; roles: unknown }

export default async function RolesPage({ searchParams }: PageProps<"/admin/roles">) {
  const [{ user, supabase, allowed }, params, { t, locale }] = await Promise.all([requireStaff("/admin/roles", "admin"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const q = param(params.q).slice(0, 100);
  const [staff, search] = await Promise.all([supabase.rpc("admin_list_staff"), q.length >= 2 ? supabase.rpc("admin_search_members", { p_query: q }) : null]);
  if (staff.error) console.error("admin_list_staff failed:", staff.error);
  if (search?.error) console.error("admin_search_members failed:", search.error);
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.roles.${key}`, vars);
  const today = todayInIndia();

  const row = (person: Person, detail: string) => {
    const isMe = person.user_id === user.id;
    const roles = person.roles as Array<{ role: string; expires_at: string | null }>;
    return (
      <li key={person.user_id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold break-words text-ink-900">{person.display_name}{isMe && <span className="font-normal text-ink-500"> ({text("you")})</span>}</p>
          <p className="mt-0.5 text-sm text-ink-500">{person.sportfo_id} · {detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {person.is_admin && <RoleChip userId={person.user_id} name={person.display_name} role="admin" removable={!isMe} />}
          {roles.map((role) => {
            const ended = role.expires_at !== null && new Date(role.expires_at) <= new Date();
            const detail = role.expires_at ? text(ended ? "ended" : "until", { date: formatDate(role.expires_at, locale) }) : undefined;
            return <RoleChip key={role.role} userId={person.user_id} name={person.display_name} role={role.role} detail={detail} removable={!isMe} />;
          })}
          {isMe ? <p className="text-sm text-ink-500">{text("ownAccess")}</p> : <GrantRoleDialog userId={person.user_id} name={person.display_name} today={today} />}
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      <FilterBar path="/admin/roles" filtered={q !== ""} submitLabel={text("searchAction")}><FilterInput name="q" label={text("search")} value={q} placeholder={text("searchHint")} className="sm:w-96" /></FilterBar>
      {search && (
        <Panel title={text("results")}>
          {search.error ? <LoadError message={t("adminModule.loadError")} /> : (search.data ?? []).length === 0 ? <p className="text-sm text-ink-600">{text("noResults")}</p> : (
            <ul className="divide-y divide-border-default">{(search.data ?? []).map((person) => row(person, person.registrations.map((type) => registrationLabel(type, t)).join(", ") || t("adminModule.support.none")))}</ul>
          )}
        </Panel>
      )}
      <Panel title={text("staff")} description={text("staffNote")}>
        {staff.error ? <LoadError message={t("adminModule.loadError")} /> : (
          <ul className="divide-y divide-border-default">
            {(staff.data ?? []).map((person) => row(person, person.last_action_at ? text("lastActive", { date: formatDate(person.last_action_at, locale) }) : text("neverActive")))}
          </ul>
        )}
      </Panel>
    </>
  );
}
