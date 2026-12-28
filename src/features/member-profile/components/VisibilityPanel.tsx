import Link from "next/link";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";
import { setVisibilityAction } from "../actions";
import { ActionButton } from "./ActionButton";
import { CopyButton } from "./CopyButton";

interface VisibilityPanelProps { isPublic: boolean; isSubmitted: boolean; slug: string | null; needsConsent: boolean }

export async function VisibilityPanel({ isPublic, isSubmitted, slug, needsConsent }: VisibilityPanelProps) {
  const { t } = await getServerTranslations();
  const v = (key: string) => t(`profileModule.visibility.${key}`);
  return (
    <Panel
      title={v("title")}
      description={isPublic ? v("onDescription") : isSubmitted ? v("offDescription") : v("draftDescription")}
      action={<StatusPill status={isPublic ? "active" : "archived"} label={v(isPublic ? "on" : "off")} />}
    >
      {isPublic && slug && (
        <div className="mb-5 rounded-xl bg-surface-muted px-4 py-3">
          <p className="text-sm text-ink-500">{v("link")}</p>
          <p className="mt-0.5 font-medium break-all text-ink-900 select-all">/a/{slug}</p>
        </div>
      )}
      {needsConsent && !isPublic ? (
        <p className="text-sm leading-relaxed text-ink-600">
          {t("profileModule.consentNeeded")}{" "}
          <Link href="/workspace/guardian" className="font-semibold text-brand-700 underline underline-offset-2">{t("profileModule.familyLink")}</Link>
        </p>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {isPublic && slug && <CopyButton path={`/a/${slug}`} label={v("copy")} />}
          {isPublic && slug && <Link href={`/a/${slug}`} className={buttonClass("secondary")}>{v("view")}</Link>}
          {isSubmitted && (
            <ActionButton action={setVisibilityAction} fields={{ public: String(!isPublic) }} variant={isPublic ? "danger" : "secondary"}>
              {v(isPublic ? "turnOff" : "turnOn")}
            </ActionButton>
          )}
        </div>
      )}
    </Panel>
  );
}
