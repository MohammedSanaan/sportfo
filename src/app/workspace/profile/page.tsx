import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { createSportfoIdAction } from "@/features/member-profile/actions";
import { ActionButton } from "@/features/member-profile/components/ActionButton";
import { CopyButton } from "@/features/member-profile/components/CopyButton";
import { ProgressBar } from "@/features/member-profile/components/ProgressBar";
import { PublicListingPanel } from "@/features/directory/PublicListingPanel";
import { VisibilityPanel } from "@/features/member-profile/components/VisibilityPanel";
import { mayBeVisible } from "@/features/member-profile/consent";
import { athleteCompletion, completionPercent, roleCompletion } from "@/features/member-profile/completion";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { loadAthleteDraft } from "@/lib/athlete/registration-draft";
import { formatDate } from "@/lib/format-date";
import { getProfileHrefForCategory, getRegistrationCategoryByType, REGISTRATION_CATEGORIES } from "@/lib/registration/categories";

export const metadata: Metadata = { title: "Your profile | SportFo" };

export default async function ProfilePage() {
  const { user, access, supabase } = await requireUser("/workspace/profile");
  const { t, locale } = await getServerTranslations();
  const p = (key: string, vars?: Record<string, string | number>) => t(`profileModule.profile.${key}`, vars);
  const [registrations, cards, athlete, visible] = await Promise.all([
    supabase.from("registrations").select("registration_type, status, registered_at").eq("user_id", user.id).order("created_at"),
    getMemberCards(supabase, [user.id]),
    loadAthleteDraft(supabase, user.id),
    mayBeVisible(supabase, user.id, access),
  ]);
  if (registrations.error) console.error("profile registrations failed:", registrations.error);

  const roleRows = (registrations.data ?? []).flatMap((row) => {
    const category = getRegistrationCategoryByType(row.registration_type);
    return category ? [{ ...row, category }] : [];
  });
  const roles = await Promise.all(roleRows.map(async (row) => {
    const { category } = row;
    if (category.id === "athlete") {
      const items = athlete.draft ? athleteCompletion(athlete.draft.profile, athlete.draft.sport, athlete.draft.achievements.length) : [];
      return { ...row, percent: completionPercent(items), missing: items.filter((item) => !item.done).map((item) => p(`items.${item.key}`)) };
    }
    const { data, error } = await supabase.rpc("get_own_role_registration", { p_registration_type: row.registration_type });
    if (error) console.error("get_own_role_registration failed:", error);
    const fields = ((data as { fields?: Record<string, unknown> } | null)?.fields) ?? {};
    const items = roleCompletion((category.fields ?? []).map((field) => field.id), fields);
    return { ...row, percent: completionPercent(items), missing: items.filter((item) => !item.done).map((item) => t(`registerHub.categories.${category.id}.fields.${item.key}.label`)) };
  }));

  const me = cards.get(user.id);
  const held = new Set(roleRows.map((row) => row.registration_type));
  const available = REGISTRATION_CATEGORIES.filter((category) => !held.has(category.registrationType));
  const profile = athlete.draft?.profile;
  const sport = athlete.draft?.sport;
  const contact = [
    [p("phone"), user.phone ? `+${user.phone.replace(/^\+/, "")}` : profile?.mobile_number],
    [p("email"), user.email || profile?.email],
    [p("location"), [profile?.city, profile?.state, profile?.country].filter(Boolean).join(", ")],
  ];
  const sportDetails = [
    [p("sport"), sport?.primary_sport],
    [p("otherSports"), sport?.secondary_sports?.join(", ")],
    [p("discipline"), sport?.sport_discipline || sport?.position_role],
    [p("skill"), sport?.skill_level && t(`options.skillLevel.${sport.skill_level}`)],
    [p("competition"), sport?.competition_level === "other" ? sport.competition_level_other : sport?.competition_level && t(`options.competitionLevel.${sport.competition_level}`)],
    [p("club"), profile?.club_academy],
    [p("school"), profile?.school_college],
  ].filter(([, value]) => value);
  const details = (rows: Array<Array<string | null | undefined>>) => (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-ink-500">{label}</dt>
          <dd className="mt-0.5 font-medium break-words text-ink-900">{value || t("profileModule.notSet")}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
      <PageHeader title={p("title")} description={p("description")} />

      <Panel>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <AthleteAvatar fullName={me?.displayName ?? null} photoUrl={me?.photoUrl ?? null} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight break-words text-ink-900">{me?.displayName ?? t("account.sportfoUser")}</h2>
            {me?.sportfoId && <p className="mt-1 text-ink-600">{p("idLabel")} <span className="font-semibold text-ink-900 tabular-nums select-all">{me.sportfoId}</span></p>}
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-500">{me?.sportfoId ? p("idExplain") : p("noId")}</p>
          </div>
          {me?.sportfoId
            ? <CopyButton value={me.sportfoId} label={p("copyId")} />
            : <ActionButton action={createSportfoIdAction}>{p("getId")}</ActionButton>}
        </div>
      </Panel>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink-900">{p("rolesTitle")}</h2>
          <p className="mt-1 text-sm text-ink-500">{p("rolesDescription")} {p("completeNote")}</p>
        </div>
        {registrations.error ? (
          <Panel><p className="text-sm text-ink-600">{t("profileModule.loadError")}</p></Panel>
        ) : roles.length === 0 ? (
          <EmptyState icon={UserPlus} title={p("noRoles")} description={p("noRolesDescription")} />
        ) : (
          <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
            {roles.map((role) => {
              const draft = role.status === "draft";
              const editHref = role.category.id === "athlete" ? "/athlete/register" : `/register/${role.category.slug}`;
              const name = t(`home.community.roles.${role.category.roleKey}.title`);
              return (
                <li key={role.registration_type} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h3 className="font-semibold text-ink-900">{name}</h3>
                      {draft
                        ? <StatusPill status="draft" label={p("draft")} />
                        : role.registered_at && <span className="text-sm text-ink-500">{p("since", { date: formatDate(role.registered_at, locale) })}</span>}
                    </div>
                    <div className="mt-3 flex items-center gap-4">
                      <div className="max-w-56 flex-1"><ProgressBar value={role.percent} label={name} /></div>
                      <span className="text-sm font-medium text-ink-600 tabular-nums">{p("complete", { percent: role.percent })}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink-500">{role.missing.length ? p("missing", { items: role.missing.join(", ") }) : p("allDone")}</p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {role.category.id === "athlete" && !draft && <Link href={getProfileHrefForCategory(role.category)} className={buttonClass("quiet")}>{p("viewAthlete")}</Link>}
                    <Link href={editHref} className={buttonClass("secondary")}>{p(draft ? "continueRole" : "editDetails")}</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {profile && (
        <VisibilityPanel isPublic={profile.is_public} slug={profile.public_slug} isSubmitted={profile.profile_status === "submitted"} needsConsent={!visible} />
      )}

      <PublicListingPanel />

      {sportDetails.length > 0 && (
        <Panel title={p("sportTitle")} action={<Link href="/workspace/journey" className={buttonClass("quiet")}>{p("journeyLink")}</Link>}>{details(sportDetails)}</Panel>
      )}

      <Panel title={p("contactTitle")} description={p("contactDescription")}>{details(contact)}</Panel>

      {available.length > 0 && (
        <Panel title={p("addRole")} description={p("addRoleDescription")}>
          <ul className="-mx-3 grid sm:grid-cols-2">
            {available.map((category) => (
              <li key={category.id}>
                <Link href={category.id === "athlete" ? "/athlete/register" : `/register/${category.slug}`} className="flex h-full min-h-11 flex-col justify-center rounded-xl px-3 py-2.5 hover:bg-surface-muted">
                  <span className="font-medium text-ink-800">{t(`home.community.roles.${category.roleKey}.title`)}</span>
                  <span className="text-sm text-ink-500">{t(`home.community.roles.${category.roleKey}.description`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
