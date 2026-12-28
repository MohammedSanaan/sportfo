import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { OrgLogo } from "@/features/organisations/components/OrgLogo";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";
import type { PublicOrganisation } from "../organisations";
import type { PublicPerson } from "../people";

const LIST = "divide-y divide-border-default rounded-2xl border border-border-default bg-surface px-2 sm:px-3";
const ROW = "flex items-center gap-4 rounded-xl px-2 py-4 transition-colors hover:bg-surface-muted sm:px-3";

export async function OrganisationList({ organisations }: { organisations: PublicOrganisation[] }) {
  const { t } = await getServerTranslations();
  const today = todayInIndia();
  return (
    <ul className={LIST}>
      {organisations.map((org) => (
        <li key={org.id}>
          <Link href={`/organisations/${org.slug}`} className={ROW}>
            <OrgLogo path={org.logo_path} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words text-ink-900">{org.name}</span>
              <span className="mt-0.5 block text-sm break-words text-ink-500">
                {[t(`organisationsModule.kinds.${org.kind}`), [org.city, org.state].filter(Boolean).join(", "), org.sports.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}
              </span>
            </span>
            {effectiveVerification(org, today) === "verified" && (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-emerald-800"><BadgeCheck aria-hidden className="h-4 w-4" />{t("workspace.verified")}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function PeopleList({ people }: { people: PublicPerson[] }) {
  const { t } = await getServerTranslations();
  return (
    <ul className={LIST}>
      {people.map((person) => (
        <li key={`${person.kind}-${person.slug}`}>
          <Link href={person.kind === "athlete" ? `/a/${person.slug}` : `/people/${person.slug}`} className={ROW}>
            <AthleteAvatar fullName={person.display_name} size="sm" photoUrl={buildProfilePhotoUrl(person.photo_path)} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words text-ink-900">{person.display_name}</span>
              {person.headline && <span className="mt-0.5 block text-sm break-words text-ink-700">{person.headline}</span>}
              <span className="mt-0.5 block text-sm break-words text-ink-500">
                {[t(`organisationsModule.people.kinds.${person.kind}`), (person.sports ?? []).slice(0, 3).join(", "), [person.city, person.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
