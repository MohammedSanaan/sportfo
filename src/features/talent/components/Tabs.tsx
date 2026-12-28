import { TabLinks } from "@/components/workspace/TabLinks";
import { hasPlatformRole, type Access } from "@/lib/access/get-access";
import type { TalentT } from "../strings-server";

type ScoutTab = "search" | "pipeline" | "assessments" | "rubrics" | "plans" | "access";

export function ScoutTabs({ active, access, m }: { active: ScoutTab; access: Access; m: TalentT }) {
  const scout = hasPlatformRole(access, "scout");
  const tabs: [ScoutTab, string, boolean][] = [
    ["search", "/workspace/talent", true],
    ["pipeline", "/workspace/talent/pipeline", scout],
    ["assessments", "/workspace/talent/assessments", scout || hasPlatformRole(access, "assessor")],
    ["rubrics", "/workspace/talent/rubrics", scout],
    ["plans", "/workspace/talent/plans", true],
    ["access", "/workspace/talent/access", true],
  ];
  return <TabLinks label={m("tabs.label")} tabs={tabs.filter(([, , show]) => show).map(([key, href]) => ({ href, label: m(`tabs.${key}`), active: key === active }))} />;
}

type AthleteTab = "discovery" | "activity" | "invitations" | "assessments" | "videos" | "plans";

export function AthleteTabs({ active, m }: { active: AthleteTab; m: TalentT }) {
  const tabs: [AthleteTab, string][] = [
    ["discovery", "/workspace/talent/me"], ["activity", "/workspace/talent/me/activity"], ["invitations", "/workspace/talent/me/invitations"],
    ["assessments", "/workspace/talent/me/assessments"], ["videos", "/workspace/talent/me/videos"], ["plans", "/workspace/talent/plans"],
  ];
  return <TabLinks label={m("me.tabsLabel")} tabs={tabs.map(([key, href]) => ({ href, label: m(`me.tabs.${key}`), active: key === active }))} />;
}

export function OrgTalentTabs({ active, slug, m }: { active: "pipeline" | "assessments" | "rubrics"; slug: string; m: TalentT }) {
  const base = `/workspace/organisations/${slug}/talent`;
  return (
    <TabLinks label={m("tabs.label")} tabs={(["pipeline", "assessments", "rubrics"] as const).map((key) => ({
      href: key === "pipeline" ? base : `${base}/${key}`, label: m(`tabs.${key}`), active: key === active,
    }))} />
  );
}
