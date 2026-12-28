"use client";

import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { requestVerificationAction } from "../actions";
import { Choice, ChoiceGroup } from "./Choice";

interface VerifyFormProps {
  type: "record" | "achievement";
  id: string;
  documents: Array<{ id: string; title: string; category: string }>;
  hasCertificate: boolean;
}

export function VerifyForm({ type, id, documents, hasCertificate }: VerifyFormProps) {
  const { t } = useTranslation();
  const v = (key: string) => t(`profileModule.verify.${key}`);
  return (
    <ActionForm action={requestVerificationAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="id" value={id} />
          <ChoiceGroup legend={v("evidence")} hint={v("evidenceHint")} error={errors.documents} className="-mx-3 max-h-72 overflow-y-auto">
            {hasCertificate && <Choice type="checkbox" name="certificate" value="yes" defaultChecked label={v("useCertificate")} hint={v("useCertificateHint")} />}
            {documents.map((document) => (
              <Choice key={document.id} type="checkbox" name="documents" value={document.id} label={document.title} hint={t(`profileModule.vault.categories.${document.category}`)} />
            ))}
          </ChoiceGroup>
          <Textarea id="statement" name="statement" rows={3} maxLength={4000} optional label={v("statement")} />
          <SubmitButton variant="secondary" className="w-full sm:w-fit">{v("submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
