import type { Access } from "@/lib/access/get-access";
import type { ProfileStrength } from "@/lib/athlete/profile-strength";

export interface NextStep {
  /** i18n key under workspace.home.steps.{key}. */
  key: "chooseRole" | "finishDraft" | "linkGuardian" | "giveConsent" | "answerReviewer" | "invitation" | "personal" | "sport" | "achievement" | "verifyOrg";
  href: string;
  vars?: Record<string, string>;
}

export interface NextStepInput {
  access: Pick<Access, "is_minor" | "registrations" | "organisations" | "children">;
  draftHref: string | null;
  strength: ProfileStrength | null;
  hasVerifiedGuardian: boolean;
  hasPlatformConsent: boolean;
  clarifications: number;
  invitations: number;
}

const STRENGTH_STEPS = ["personal", "sport", "achievement"] as const;

// Ordered by what blocks people most: things someone is waiting on first,
// then what unlocks features, then profile polish. At most three are shown
// so the home page never becomes a nagging checklist.
export function getNextSteps(input: NextStepInput): NextStep[] {
  const { access } = input;
  const steps: NextStep[] = [];
  if (input.clarifications > 0) steps.push({ key: "answerReviewer", href: "/workspace/verification" });
  if (input.invitations > 0) steps.push({ key: "invitation", href: "/workspace/organisations" });
  if (access.is_minor && !input.hasVerifiedGuardian) steps.push({ key: "linkGuardian", href: "/workspace/guardian" });
  if (access.is_minor && input.hasVerifiedGuardian && !input.hasPlatformConsent) steps.push({ key: "giveConsent", href: "/workspace/guardian" });
  if (access.registrations.length === 0) {
    steps.push(input.draftHref ? { key: "finishDraft", href: input.draftHref } : { key: "chooseRole", href: "/#community" });
  }
  for (const org of access.organisations) {
    if (org.verification_status === "unverified" && (org.role === "owner" || org.role === "admin")) {
      steps.push({ key: "verifyOrg", href: `/workspace/organisations/${org.slug}`, vars: { name: org.name } });
    }
  }
  STRENGTH_STEPS.forEach((key, index) => {
    const item = input.strength?.items[index];
    if (item && !item.complete) steps.push({ key, href: item.href });
  });
  return steps.slice(0, 3);
}
