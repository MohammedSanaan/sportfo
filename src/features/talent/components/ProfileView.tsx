import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, ClipboardList, Lightbulb, PenLine, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import type { MemberCard } from "@/lib/access/member-cards";
import { certificateLevel, competitionLevel, skillLevel, type TalentProfile } from "../data";
import type { TalentT } from "../strings-server";
import { AssessmentView } from "./AssessmentView";
import { Facts, Prose } from "./fields";

// Four kinds of information that must never be mistaken for one another.
// Each has its own words, icon and tint, so colour is never the only cue.
const KINDS: Record<"verified" | "self" | "assessed" | "recommended", { icon: LucideIcon; head: string; border: string }> = {
  verified: { icon: BadgeCheck, head: "bg-emerald-50 text-emerald-900", border: "border-emerald-200" },
  self: { icon: PenLine, head: "bg-slate-100 text-ink-800", border: "border-border-strong" },
  assessed: { icon: ClipboardList, head: "bg-brand-50 text-brand-900", border: "border-brand-200" },
  recommended: { icon: Lightbulb, head: "bg-amber-50 text-amber-900", border: "border-amber-200" },
};

function Kind({ kind, m, children }: { kind: keyof typeof KINDS; m: TalentT; children: ReactNode }) {
  const { icon: Icon, head, border } = KINDS[kind];
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-surface", border)}>
      <div className={cn("flex items-start gap-3 px-5 py-4 sm:px-6", head)}>
        <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <h2 className="text-base font-semibold tracking-tight">{m(`profile.${kind}.title`)}</h2>
          <p className="mt-0.5 text-sm leading-relaxed">{m(`profile.${kind}.hint`)}</p>
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

const Quiet = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-ink-500">{children}</p>;

function Results({ results, m, locale }: { results: TalentProfile["results"]; m: TalentT; locale: string }) {
  return (
    <ul className="divide-y divide-border-default">
      {results.map((result) => (
        <li key={result.id} className="py-3 first:pt-0 last:pb-0">
          <p className="text-[15px] font-medium break-words text-ink-900">{result.title || m("profile.untitledResult")}</p>
          <p className="mt-0.5 text-sm text-ink-500">{[certificateLevel(result.level), result.medal && m(`profile.medals.${result.medal}`), formatDate(result.date, locale)].filter(Boolean).join(" · ")}</p>
        </li>
      ))}
    </ul>
  );
}

export function ProfileView({ profile, people, m, locale }: { profile: TalentProfile; people: Map<string, MemberCard>; m: TalentT; locale: string }) {
  const verified = profile.results.filter((result) => result.verified);
  const claimed = profile.results.filter((result) => !result.verified);
  const recommendations = profile.assessments.filter((assessment) => assessment.recommendation);
  const assessor = (id: string | null) => (id && people.get(id)?.displayName) || m("assess.formerAssessor");
  return (
    <div className="flex flex-col gap-6">
      <Kind kind="verified" m={m}>
        {verified.length ? <Results results={verified} m={m} locale={locale} /> : <Quiet>{m(profile.shows_results ? "profile.verified.empty" : "profile.verified.hidden")}</Quiet>}
      </Kind>

      <Kind kind="self" m={m}>
        <div className="flex flex-col gap-6">
          <Facts items={[
            { label: m("profile.sport"), value: [profile.sport, profile.discipline].filter(Boolean).join(", ") },
            { label: m("profile.position"), value: profile.position },
            { label: m("profile.level"), value: competitionLevel(profile.competition_level) },
            { label: m("profile.skill"), value: skillLevel(profile.skill_level) },
            { label: m("profile.otherSports"), value: profile.secondary_sports?.join(", ") },
            { label: m("profile.location"), value: [profile.city, profile.state].filter(Boolean).join(", ") },
            { label: m("profile.age"), value: profile.age_band && m(`ageBands.${profile.age_band}`) },
            { label: m("profile.openTo"), value: profile.availability.map((value) => m(`availability.${value}`)).join(", ") },
            { label: m("profile.availableFrom"), value: formatDate(profile.available_from, locale) },
          ]} />
          <Prose title={m("profile.note")}>{profile.note}</Prose>
          <Prose title={m("profile.about")}>{profile.bio}</Prose>
          {claimed.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-ink-900">{m("profile.unverifiedResults")}</h3>
              <Results results={claimed} m={m} locale={locale} />
            </div>
          )}
          {profile.videos.length > 0 && (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-ink-900">{m("profile.videos")}</h3>
              <ul>
                {profile.videos.map((video) => (
                  <li key={video.id}><Link prefetch={false} href={`/workspace/talent/videos/${video.id}`} className="inline-flex min-h-11 flex-wrap items-center gap-x-2 rounded text-[15px] font-medium text-brand-700 hover:underline">{video.title}<span className="text-sm font-normal text-ink-500">{formatDate(video.recorded_on, locale)}</span></Link></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Kind>

      <Kind kind="assessed" m={m}>
        {profile.assessments.length ? (
          <div className="flex flex-col divide-y divide-border-default">
            {profile.assessments.map((assessment) => (
              <article key={assessment.id} className="py-7 first:pt-0 last:pb-0">
                <h3 className="text-base font-semibold text-ink-900">{m("trends.rubric", { name: assessment.rubric, version: assessment.version })}</h3>
                <p className="mt-1 mb-5 text-sm leading-relaxed text-ink-500">
                  {[formatDate(assessment.assessed_on, locale), assessor(assessment.assessor_id), assessment.organisation, assessment.context, assessment.conditions, assessment.is_amendment && m("correction.isAmendment"), assessment.conflict_declared && m("conflict.wasDeclared")].filter(Boolean).join(" · ")}
                </p>
                <AssessmentView m={m} {...assessment} />
              </article>
            ))}
          </div>
        ) : <Quiet>{m(profile.shows_assessments ? "profile.assessed.empty" : "profile.assessed.hidden")}</Quiet>}
      </Kind>

      <Kind kind="recommended" m={m}>
        {recommendations.length ? (
          <ul className="divide-y divide-border-default">
            {recommendations.map((assessment) => (
              <li key={assessment.id} className="py-4 first:pt-0 last:pb-0">
                <p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-800">{assessment.recommendation}</p>
                <p className="mt-1.5 text-sm text-ink-500">{[assessor(assessment.assessor_id), formatDate(assessment.assessed_on, locale)].join(" · ")}</p>
              </li>
            ))}
          </ul>
        ) : <Quiet>{m("profile.recommended.empty")}</Quiet>}
      </Kind>
    </div>
  );
}
