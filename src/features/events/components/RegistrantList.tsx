"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { StatusPill } from "@/components/workspace/StatusPill";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import type { Database } from "@/types/supabase";
import { checkInAction, decideRegistrationsAction, recordPaymentAction } from "../actions";

type Registrant = Database["public"]["Functions"]["get_event_registrants"]["Returns"][number];

interface RegistrantListProps {
  eventId: string;
  rows: Registrant[];
  /** Whether the event still takes decisions. */
  canDecide: boolean;
  canCheckIn: boolean;
}

const PAYMENT_TONE = { pending: "warning", paid: "success", refund_due: "warning", refunded: "neutral" } as const;

export function RegistrantList({ eventId, rows, canDecide, canCheckIn }: RegistrantListProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const isDecidable = (row: Registrant) => canDecide && ["pending", "waitlisted"].includes(row.status);
  const decidable = rows.filter(isDecidable).map((row) => row.registration_id);
  // A row that was just decided is no longer selectable, so drop it here.
  const chosen = selected.filter((id) => decidable.includes(id));
  const toggle = (id: string, isOn: boolean) => setSelected(isOn ? [...chosen, id] : chosen.filter((item) => item !== id));

  return (
    <div className="flex flex-col gap-4">
      {decidable.length > 0 && (
        <div className="flex flex-col gap-3">
          <label className="flex min-h-11 w-fit items-center gap-3 px-4 text-sm font-medium text-ink-800 sm:px-5">
            <input
              type="checkbox" className="h-5 w-5 accent-brand-600" checked={chosen.length === decidable.length}
              onChange={(event) => setSelected(event.target.checked ? decidable : [])}
            />
            {t("eventsModule.registrants.selectAll")}
          </label>
          {chosen.length > 0 && (
            <ActionForm action={decideRegistrationsAction} onSuccess={() => setSelected([])} confirm={t("eventsModule.registrants.rejectConfirm")} className="rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:p-5">
              <input type="hidden" name="eventId" value={eventId} />
              {chosen.map((id) => <input key={id} type="hidden" name="registration" value={id} />)}
              <p aria-live="polite" className="mb-3 text-sm font-semibold text-ink-900">{t("eventsModule.registrants.selected", { count: chosen.length })}</p>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
                <div className="flex-1"><Input id="bulk-note" name="note" optional maxLength={1000} label={t("eventsModule.registrants.bulkNote")} /></div>
                <div className="flex flex-wrap gap-2.5">
                  <SubmitButton name="decision" value="confirmed">{t("eventsModule.registrants.accept")}</SubmitButton>
                  <SubmitButton name="decision" value="waitlisted" variant="secondary">{t("eventsModule.registrants.waitlist")}</SubmitButton>
                  <SubmitButton name="decision" value="rejected" variant="danger">{t("eventsModule.registrants.reject")}</SubmitButton>
                </div>
              </div>
            </ActionForm>
          )}
        </div>
      )}
      <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
        {rows.map((row) => (
          <li key={row.registration_id} className="flex gap-4 p-4 sm:p-5">
            {decidable.length > 0 && (
              isDecidable(row) ? (
                <input
                  type="checkbox" aria-label={t("eventsModule.registrants.select", { name: row.display_name })} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
                  checked={chosen.includes(row.registration_id)} onChange={(event) => toggle(row.registration_id, event.target.checked)}
                />
              ) : <span className="w-5 shrink-0" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="font-semibold break-words text-ink-900">{row.display_name}</p>
                <p className="mt-0.5 text-sm text-ink-600">{row.category_name}</p>
                <p className="mt-0.5 text-sm text-ink-500">
                  {[
                    row.reference,
                    row.age_on_day !== null && t("eventsModule.registrants.age", { age: row.age_on_day }),
                    row.is_junior && t("eventsModule.registrants.junior"),
                    row.checked_in_at && t("eventsModule.registrants.checkedIn", { time: formatDateTime(row.checked_in_at) }),
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {row.payment_status !== "not_required" && (row.status === "confirmed" || row.payment_status !== "pending") && (
                  <StatusPill status={row.payment_status} tone={PAYMENT_TONE[row.payment_status as keyof typeof PAYMENT_TONE]} label={t(`eventsModule.common.paymentStatus.${row.payment_status}`)} />
                )}
                <StatusPill status={row.status} label={t(`workspace.status.${row.status}`)} />
                {canCheckIn && row.status === "confirmed" && (
                  <ActionForm action={checkInAction}>
                    <input type="hidden" name="registrationId" value={row.registration_id} />
                    <SubmitButton name="present" value={row.checked_in_at ? "false" : "true"} variant={row.checked_in_at ? "quiet" : "secondary"}>
                      {t(row.checked_in_at ? "eventsModule.registrants.undoCheckIn" : "eventsModule.registrants.checkIn")}
                    </SubmitButton>
                  </ActionForm>
                )}
                <ManageDialog eventId={eventId} row={row} canDecide={canDecide} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ManageDialog({ eventId, row, canDecide }: { eventId: string; row: Registrant; canDecide: boolean }) {
  const { t } = useTranslation();
  const r = (key: string, vars?: Record<string, string | number>) => t(`eventsModule.registrants.${key}`, vars);
  const id = row.registration_id;
  const isWaiting = ["pending", "waitlisted"].includes(row.status);
  const facts = [
    [row.reference, row.sportfo_id].filter(Boolean).join(" · "),
    row.by_guardian && r("byGuardian"),
    row.note && r("note", { note: row.note }),
    row.decision_note && r("decisionNote", { note: row.decision_note }),
  ].filter(Boolean);
  return (
    <Dialog trigger={r("manage")} triggerVariant="quiet" triggerClassName="px-3" title={row.display_name} description={row.category_name}>
      {(close) => (
        <div className="flex flex-col gap-7">
          <ul className="flex flex-col gap-1 text-sm break-words text-ink-700">{facts.map((fact) => <li key={String(fact)}>{fact}</li>)}</ul>
          {canDecide && (isWaiting || row.status === "confirmed") && (
            <ActionForm action={decideRegistrationsAction} onSuccess={close} className="flex flex-col gap-4">
              <h3 className="font-semibold text-ink-900">{r("decision")}</h3>
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="registration" value={id} />
              <Textarea id={`note-${id}`} name="note" rows={2} maxLength={1000} optional={isWaiting} label={r("bulkNote")} helperText={isWaiting ? undefined : r("removeHelp")} />
              <div className="flex flex-wrap gap-2.5">
                {isWaiting ? (
                  <>
                    <SubmitButton name="decision" value="confirmed">{r("accept")}</SubmitButton>
                    {row.status === "pending" && <SubmitButton name="decision" value="waitlisted" variant="secondary">{r("waitlist")}</SubmitButton>}
                    <SubmitButton name="decision" value="rejected" variant="danger">{r("reject")}</SubmitButton>
                  </>
                ) : <SubmitButton name="decision" value="rejected" variant="danger">{r("removeConfirmed")}</SubmitButton>}
              </div>
            </ActionForm>
          )}
          {["pending", "paid", "refund_due"].includes(row.payment_status) && (row.status === "confirmed" || row.payment_status !== "pending") && (
            <ActionForm action={recordPaymentAction} onSuccess={close} className="flex flex-col gap-4">
              <div>
                <h3 className="font-semibold text-ink-900">{r("payment")}: {formatInr(row.fee_inr)}</h3>
                <p className="mt-1 text-sm text-ink-500">{r("paymentHelp")}</p>
              </div>
              <input type="hidden" name="registrationId" value={id} />
              {row.payment_status === "pending" && (
                <Select
                  id={`method-${id}`} name="method" required defaultValue="" label={r("paymentMethod")} placeholder={r("chooseMethod")}
                  options={["cash", "upi", "bank_transfer", "other"].map((value) => ({ value, label: t(`eventsModule.common.method.${value}`) }))}
                />
              )}
              <Input id={`payment-note-${id}`} name="note" maxLength={500} optional={row.payment_status !== "paid"} defaultValue="" label={r("paymentNote")} />
              <div className="flex flex-wrap gap-2.5">
                {row.payment_status === "pending"
                  ? <SubmitButton name="status" value="paid" variant="secondary">{r("markPaid")}</SubmitButton>
                  : <SubmitButton name="status" value="refunded" variant="secondary">{r("markRefunded")}</SubmitButton>}
                {row.payment_status === "paid" && <SubmitButton name="status" value="pending" variant="danger">{r("undoPaid")}</SubmitButton>}
              </div>
            </ActionForm>
          )}
        </div>
      )}
    </Dialog>
  );
}
