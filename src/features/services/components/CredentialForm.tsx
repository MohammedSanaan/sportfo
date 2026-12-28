"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { Tables } from "@/types/supabase";
import { submitCredentialAction } from "../actions";
import { EvidencePicker, type EvidenceDocument } from "./EvidencePicker";

interface CredentialFormProps { credential?: Tables<"service_credentials">; documents: EvidenceDocument[]; variant?: ButtonVariant }

export function CredentialForm({ credential, documents, variant = "primary" }: CredentialFormProps) {
  const { t } = useTranslation();
  const id = credential?.id ?? "new";
  return (
    <Dialog trigger={t(credential ? "servicesModule.credentials.again" : "servicesModule.credentials.add")} triggerVariant={variant}
      title={t(credential ? "servicesModule.credentials.again" : "servicesModule.credentials.add")} description={t("servicesModule.credentials.formHelp")}>
      {(close) => (
        <ActionForm action={submitCredentialAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              {credential && <input type="hidden" name="id" value={credential.id} />}
              <Input id={`qualification-${id}`} name="qualification" maxLength={160} label={t("servicesModule.credentials.qualification")} helperText={t("servicesModule.credentials.qualificationHelp")} defaultValue={credential?.qualification} error={errors.qualification} />
              <Input id={`issuer-${id}`} name="issuer" maxLength={160} label={t("servicesModule.credentials.issuer")} defaultValue={credential?.issuer} error={errors.issuer} />
              <div className="grid grid-cols-2 gap-4">
                <Input id={`issuedYear-${id}`} name="issuedYear" optional inputMode="numeric" maxLength={4} label={t("servicesModule.credentials.year")} defaultValue={credential?.issued_year ?? ""} error={errors.issuedYear} />
                <Input id={`yearsExperience-${id}`} name="yearsExperience" optional inputMode="numeric" maxLength={2} label={t("servicesModule.credentials.years")} defaultValue={credential?.years_experience ?? ""} error={errors.yearsExperience} />
              </div>
              <Textarea id={`credential-scope-${id}`} name="scope" optional rows={2} maxLength={1000} label={t("servicesModule.credentials.scope")} helperText={t("servicesModule.credentials.scopeHelp")} defaultValue={credential?.scope ?? ""} />
              <EvidencePicker legend={t("servicesModule.credentials.evidence")} helperText={t("servicesModule.credentials.evidenceHelp")} documents={documents} category="certificate" error={errors.documents} />
              <SubmitButton>{t("servicesModule.credentials.send")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
