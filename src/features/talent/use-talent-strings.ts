"use client";

import { useTranslation } from "@/i18n/LocaleProvider";

export function useTalentStrings() {
  const { t, locale } = useTranslation();
  return { t, locale, m: (key: string, vars?: Record<string, string | number>) => t(`talentModule.${key}`, vars) };
}
