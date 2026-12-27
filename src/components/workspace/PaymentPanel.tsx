import { ShieldCheck } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";
import { getPaymentLink } from "@/lib/payments/config";
import { formatInr } from "@/lib/format-inr";
import { buttonClass } from "@/components/workspace/button-class";

interface PaymentPanelProps {
  amount: number;
  /** What is being paid for, already localised. */
  label: string;
  /** Shown to the payer so the organiser can match the payment. */
  reference: string;
}

export async function PaymentPanel({ amount, label, reference }: PaymentPanelProps) {
  const { t } = await getServerTranslations();
  const link = getPaymentLink();
  return (
    <section className="rounded-2xl border border-border-default bg-surface p-5">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-ink-900 tabular-nums">{formatInr(amount)}</p>
      <p className="mt-1 text-xs text-ink-500">{t("workspace.payment.reference", { reference })}</p>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "mt-4 w-full")}>
          {t("workspace.payment.pay")}
        </a>
      ) : (
        <p className="mt-4 rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">{t("workspace.payment.pending")}</p>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-500">
        <ShieldCheck aria-hidden className="h-3.5 w-3.5" />
        {t("workspace.payment.note")}
      </p>
    </section>
  );
}
