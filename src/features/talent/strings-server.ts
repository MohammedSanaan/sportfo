import { getServerTranslations } from "@/i18n/server";

/** `m("search.title")` reads talentModule.search.title; `t` reads anything. */
export async function getTalentStrings() {
  const { t, locale } = await getServerTranslations();
  return { t, locale, m: (key: string, vars?: Record<string, string | number>) => t(`talentModule.${key}`, vars) };
}
export type TalentT = Awaited<ReturnType<typeof getTalentStrings>>["m"];
