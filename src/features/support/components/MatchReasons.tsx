import { Check, Minus, X } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";

export interface MatchReason { criterion: "sport" | "state" | "age" | "need"; met: boolean | null; wanted: string }

const ICON = { true: Check, false: X, null: Minus };
const COLOUR = { true: "text-emerald-700", false: "text-red-700", null: "text-ink-500" };

/** Says, per published criterion, why a programme does or doesn't fit. */
export async function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const { t } = await getServerTranslations();
  return (
    <ul className="flex flex-col gap-2">
      {reasons.map((reason) => {
        const state = String(reason.met) as keyof typeof ICON;
        const Icon = ICON[state];
        return (
          <li key={reason.criterion} className="flex items-start gap-2 text-sm text-ink-700">
            <Icon aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${COLOUR[state]}`} />
            {t(`supportModule.reasons.${reason.criterion}.${state}`)}
          </li>
        );
      })}
    </ul>
  );
}
