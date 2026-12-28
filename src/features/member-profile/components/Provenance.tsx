import { BadgeCheck } from "lucide-react";
import { StatusPill } from "@/components/workspace/StatusPill";
import { getServerTranslations } from "@/i18n/server";

/** Says who stands behind one entry: the member, or a reviewer for this claim only. */
export async function Provenance({ status }: { status: string }) {
  const { t } = await getServerTranslations();
  if (status === "verified") {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 text-sm text-ink-600">
        <BadgeCheck aria-hidden className="h-4 w-4 text-emerald-700" />
        <span className="font-semibold text-emerald-800">{t("profileModule.journey.verifiedClaim")}</span>
        {t("profileModule.journey.verifiedHint")}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm text-ink-500">
      {t("profileModule.journey.selfReported")}
      {status !== "unverified" && status !== "pending" && <StatusPill status={status} label={t(`workspace.status.${status}`)} />}
    </span>
  );
}
