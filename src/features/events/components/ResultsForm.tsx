"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { SelectOption } from "@/types/athlete";
import { publishResultsAction, saveResultsAction, verifyResultsAction } from "../actions";

interface ResultRow { id: string; name: string; reference: string; outcome: string; placement: number | null; mark: string | null; note: string | null }

interface ResultsFormProps {
  categoryId: string;
  isPublished: boolean;
  source: string;
  sourceDetail: string;
  sources: SelectOption[];
  outcomes: SelectOption[];
  rows: ResultRow[];
}

export function ResultsForm({ categoryId, isPublished, source, sourceDetail, sources, outcomes, rows }: ResultsFormProps) {
  const { t } = useTranslation();
  const r = (key: string) => t(`eventsModule.results.${key}`);
  return (
    <ActionForm action={saveResultsAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="categoryId" value={categoryId} />
          <input type="hidden" name="published" value={String(isPublished)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select id="source" name="source" defaultValue={source} label={r("source")} placeholder={r("chooseSource")} options={sources} error={errors.source} />
            <Input id="sourceDetail" name="sourceDetail" maxLength={300} optional defaultValue={sourceDetail} label={r("sourceDetail")} helperText={r("sourceDetailHelp")} />
          </div>
          <ul className="divide-y divide-border-default border-y border-border-default">
            {rows.map((row) => (
              <li key={row.id}>
                <fieldset className="grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
                  <legend className="sr-only">{row.name}</legend>
                  <input type="hidden" name="registration" value={row.id} />
                  <div aria-hidden className="min-w-0">
                    <p className="font-medium break-words text-ink-900">{row.name}</p>
                    <p className="text-sm text-ink-500">{row.reference}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-[6rem_1fr_1fr]">
                    <Input id={`placement_${row.id}`} name={`placement_${row.id}`} type="number" inputMode="numeric" min={1} defaultValue={row.placement ?? ""} label={r("place")} error={errors[`placement_${row.id}`]} />
                    <Input id={`mark_${row.id}`} name={`mark_${row.id}`} maxLength={60} defaultValue={row.mark ?? ""} label={r("mark")} />
                    <div className="col-span-2 sm:col-span-1">
                      <Select id={`outcome_${row.id}`} name={`outcome_${row.id}`} defaultValue={row.outcome} label={r("outcome")} options={outcomes} />
                    </div>
                    {row.note && <input type="hidden" name={`note_${row.id}`} value={row.note} />}
                  </div>
                </fieldset>
              </li>
            ))}
          </ul>
          {isPublished && <Textarea id="reason" name="reason" rows={2} maxLength={1000} label={r("reason")} helperText={r("reasonHelp")} error={errors.reason} />}
          <SubmitButton variant={isPublished ? "primary" : "secondary"} className="w-full sm:w-fit">{r(isPublished ? "saveCorrection" : "save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function PublishResults({ categoryId }: { categoryId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={publishResultsAction} confirm={t("eventsModule.results.publishConfirm")}>
      <input type="hidden" name="categoryId" value={categoryId} />
      <SubmitButton>{t("eventsModule.results.publish")}</SubmitButton>
    </ActionForm>
  );
}

export function VerifyResultsForm({ categoryId, documents }: { categoryId: string; documents: Array<{ path: string; title: string }> }) {
  const { t } = useTranslation();
  const r = (key: string) => t(`eventsModule.results.${key}`);
  return (
    <ActionForm action={verifyResultsAction} className="flex flex-col gap-5">
      <input type="hidden" name="categoryId" value={categoryId} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-ink-800">{r("verifyEvidence")}</legend>
        {documents.map((document) => (
          <label key={document.path} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" name="evidence" value={document.path} className="h-5 w-5 shrink-0 accent-brand-600" />
            <span className="min-w-0 break-words">{document.title}</span>
          </label>
        ))}
      </fieldset>
      <Textarea id="statement" name="statement" rows={2} maxLength={4000} optional label={r("verifyNote")} />
      <SubmitButton variant="secondary" className="w-full sm:w-fit">{r("verifySubmit")}</SubmitButton>
    </ActionForm>
  );
}
