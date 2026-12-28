import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { LoadError } from "@/features/admin-console/components/Facts";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { FeatureFlagsForm, SettingDialog } from "@/features/admin-console/components/SettingForms";
import { labelOr } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getServerTranslations } from "@/i18n/server";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Settings | SportFo" };

// Only modules that read their switch are listed: a switch that changes
// nothing would mislead. Add a key here once its module checks it.
const WORKING_SWITCHES = ["network"];

export default async function AdminSettingsPage() {
  const [{ supabase, allowed }, { t, locale }] = await Promise.all([requireStaff("/admin/settings", "admin"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const { data, error } = await supabase.from("app_settings").select("*").order("key");
  if (error) console.error("app_settings failed:", error);
  const settings = data ?? [];
  const features = settings.find((setting) => setting.key === "features");
  const flags = Object.entries((features?.value ?? {}) as Record<string, boolean>).map(([key, on]) => ({ key, on }));
  const policies = settings.filter((setting) => typeof setting.value === "number" || typeof setting.value === "string");
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.settings.${key}`, vars);
  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      {error ? <LoadError message={t("adminModule.loadError")} /> : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {features && (
            <Panel title={text("features")} description={text("featuresNote")}>
              <FeatureFlagsForm
                key={features.updated_at}
                others={flags.filter((flag) => !WORKING_SWITCHES.includes(flag.key))}
                flags={flags.filter((flag) => WORKING_SWITCHES.includes(flag.key)).map((flag) => ({ ...flag, label: labelOr(t, `adminModule.settings.featureNames.${flag.key}`, flag.key) }))}
              />
            </Panel>
          )}
          <Panel title={text("policy")}>
            <ul className="divide-y divide-border-default">
              {policies.map((setting) => {
                const name = labelOr(t, `adminModule.settings.names.${setting.key}`, setting.key);
                const hintKey = `adminModule.settings.hints.${setting.key}`;
                const hint = t(hintKey) === hintKey ? (setting.description ?? "") : t(hintKey);
                return (
                  <li key={setting.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-900">{name}: <span className="tabular-nums">{String(setting.value)}</span></p>
                      <p className="mt-0.5 text-sm text-ink-500">{hint}{setting.updated_by && <> {text("updated", { date: formatDate(setting.updated_at, locale) })}.</>}</p>
                    </div>
                    <SettingDialog key={setting.updated_at} settingKey={setting.key} name={name} hint={hint} value={setting.value as string | number} />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
