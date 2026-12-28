"use client";

import Link from "next/link";
import { useRef } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { Panel } from "@/components/workspace/Panel";
import { CheckboxField } from "@/features/opportunities/components/CheckboxField";
import { useTranslation } from "@/i18n/LocaleProvider";
import { submitApplicationAction } from "../actions";
import type { DisclosedDocument } from "../status";

interface ApplyFormProps {
  postingId: string; orgName: string; isMinor: boolean;
  fields: Array<{ key: string; label: string; value: string }>;
  documents: DisclosedDocument[];
  requested: string[];
}

export function ApplyForm({ postingId, orgName, isMinor, fields, documents, requested }: ApplyFormProps) {
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);
  // Nothing is ticked to begin with: sharing has to be the member's own choice.
  const setAll = (checked: boolean) => {
    list.current?.querySelectorAll<HTMLInputElement>('input[name="fields"]:not(:disabled)').forEach((box) => { box.checked = checked; });
  };
  const category = (value: string) => t(`opportunitiesModule.documentCategories.${value}`);
  return (
    <ActionForm action={submitApplicationAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="postingId" value={postingId} />
          <Panel title={t("jobsModule.apply.details")} description={t("jobsModule.apply.detailsHint")}>
            {fields.length > 1 && (
              <div className="-mt-2 mb-2 -ml-5 flex">
                <button type="button" onClick={() => setAll(true)} className={buttonClass("quiet")}>{t("jobsModule.apply.selectAll")}</button>
                <button type="button" onClick={() => setAll(false)} className={buttonClass("quiet")}>{t("jobsModule.apply.clear")}</button>
              </div>
            )}
            <div ref={list} className="divide-y divide-border-default">
              {fields.map((field) => (
                <CheckboxField key={field.key} name="fields" value={field.key} label={field.label} hint={field.value} disabled={field.key === "full_name"} defaultChecked={field.key === "full_name"} />
              ))}
            </div>
          </Panel>
          <Panel title={t("jobsModule.apply.documents")} description={t("jobsModule.apply.documentsHint")}
            action={<Link href="/workspace/vault" className={buttonClass("quiet", "-mr-5")}>{t("jobsModule.apply.addDocuments")}</Link>}>
            {requested.length > 0 && <p className="mb-3 text-sm text-ink-700">{t("jobsModule.apply.documentsAsked", { list: requested.map(category).join(", ") })}</p>}
            {documents.length === 0 ? (
              <p className="text-sm text-ink-500">{t("jobsModule.apply.noDocuments")}</p>
            ) : (
              <div className="divide-y divide-border-default">
                {documents.map((document) => <CheckboxField key={document.id} name="documents" value={document.id} label={document.title} hint={category(document.category)} />)}
              </div>
            )}
          </Panel>
          <Panel>
            <Textarea id="coverNote" name="coverNote" rows={6} label={t("jobsModule.apply.cover")} helperText={t("jobsModule.apply.coverHint")} optional maxLength={3000} error={errors.coverNote} />
          </Panel>
          <Panel title={t("jobsModule.apply.who")}>
            <div className="flex flex-col gap-2 text-sm leading-relaxed text-ink-700">
              <p>{t("jobsModule.apply.whoBody", { org: orgName })}</p>
              <p>{t("jobsModule.apply.whoTime")}</p>
              {isMinor && <p>{t("jobsModule.apply.juniorNote")}</p>}
            </div>
            <div className="mt-4 border-t border-border-default pt-3">
              <CheckboxField id="consent" name="consent" label={t("jobsModule.apply.consent", { org: orgName })} error={errors.consent} />
            </div>
          </Panel>
          <SubmitButton className="w-full sm:w-fit">{t("jobsModule.apply.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
