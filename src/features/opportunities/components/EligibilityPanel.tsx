import Link from "next/link";
import { Check, Minus, X } from "lucide-react";
import { Panel } from "@/components/workspace/Panel";
import { getServerTranslations } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { ageLabel } from "../labels";
import type { EligibilityCheck, EligibilityProfile } from "../posting";
import type { Posting } from "../queries";

const ICONS = { met: Check, unmet: X, unknown: Minus };
const TONES = { met: "text-emerald-700", unmet: "text-red-700", unknown: "text-ink-500" };

export async function EligibilityPanel({ posting, profile, checks }: { posting: Posting; profile: EligibilityProfile | null; checks: EligibilityCheck[] }) {
  if (profile && checks.length === 0) return null;
  const { t } = await getServerTranslations();
  const vars = {
    age: profile?.age ?? "", range: ageLabel(t, posting.min_age, posting.max_age), sport: posting.sport ?? "", years: posting.min_experience ?? 0,
    group: t(`opportunitiesModule.genders.${posting.gender}`).toLowerCase(),
  };
  return (
    <Panel title={t("opportunitiesModule.eligibility.title")}>
      {!profile ? (
        <p className="text-sm text-ink-600">{t("opportunitiesModule.eligibility.signedOut")}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 text-sm">
            {checks.map(({ key, result }) => {
              const Icon = ICONS[result];
              const suffix = result.charAt(0).toUpperCase() + result.slice(1);
              return (
                <li key={key} className="flex gap-3">
                  <Icon aria-hidden className={cn("mt-0.5 h-4 w-4 shrink-0", TONES[result])} />
                  <span className="min-w-0 leading-relaxed text-ink-700">
                    <span className="sr-only">{t(`opportunitiesModule.eligibility.${result}`)}: </span>
                    {t(`opportunitiesModule.eligibility.${key}${suffix}`, vars)}
                    {key === "consent" && result === "unmet" && (
                      <> <Link href="/workspace/guardian" className="font-semibold text-brand-700 hover:underline">{t("opportunitiesModule.eligibility.consentLink")}</Link></>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">{t("opportunitiesModule.eligibility.note")}</p>
        </>
      )}
    </Panel>
  );
}
