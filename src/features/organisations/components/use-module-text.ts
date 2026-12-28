"use client";

import { useTranslation } from "@/i18n/LocaleProvider";

/** t() scoped to this module's strings. */
export function useModuleText() {
  const { t } = useTranslation();
  return (key: string, vars?: Record<string, string | number>) => t(`organisationsModule.${key}`, vars);
}
