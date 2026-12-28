"use client";

import { useState } from "react";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { createAccountRequestAction, setDefaultContextAction } from "../settings-actions";
import { Choice, ChoiceGroup } from "./Choice";

export function ContextForm({ contexts, current }: { contexts: Array<{ value: string; label: string; hint: string }>; current: string }) {
  const { t } = useTranslation();
  const s = (key: string) => t(`profileModule.settings.${key}`);
  return (
    <ActionForm action={setDefaultContextAction} className="flex flex-col gap-4">
      <ChoiceGroup legend={s("contextLabel")} className="-mx-3">
        {contexts.map((context) => <Choice key={context.value} type="radio" name="context" value={context.value} defaultChecked={context.value === current} label={context.label} hint={context.hint} />)}
      </ChoiceGroup>
      <SubmitButton variant="secondary" className="w-full sm:w-fit">{s("contextSave")}</SubmitButton>
    </ActionForm>
  );
}

export function AccountRequestDialog({ openKinds }: { openKinds: string[] }) {
  const { t } = useTranslation();
  const s = (key: string) => t(`profileModule.settings.${key}`);
  const kinds = ["correction", "duplicate_account", "data_export"].filter((kind) => !openKinds.includes(kind));
  const [kind, setKind] = useState("");
  if (kinds.length === 0) return null;
  return (
    <Dialog trigger={s("requestHelp")} title={s("requestTitle")} description={s("requestDescription")}>
      {(close) => (
        <ActionForm action={createAccountRequestAction} resetOnSuccess onSuccess={() => { setKind(""); close(); }} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <Select id="request-kind" name="kind" required value={kind} onChange={(event) => setKind(event.target.value)} label={s("requestKind")} error={errors.kind} options={kinds.map((value) => ({ value, label: s(`kinds.${value}`) }))} />
              <Textarea id="request-details" name="details" maxLength={2000} optional={kind === "data_export"} label={s("requestDetails")} helperText={s("requestDetailsHint")} error={errors.details} />
              <SubmitButton>{s("sendRequest")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function DeleteAccountDialog() {
  const { t } = useTranslation();
  const s = (key: string) => t(`profileModule.settings.${key}`);
  return (
    <Dialog trigger={s("deleteOpen")} triggerVariant="danger" title={s("deleteTitle")} description={s("deleteDescription")}>
      {(close) => (
        <ActionForm action={createAccountRequestAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="kind" value="deletion" />
              <Textarea id="delete-reason" name="details" rows={3} maxLength={2000} optional label={s("deleteReason")} />
              <div>
                <Choice type="checkbox" name="acknowledge" value="yes" required label={s("deleteAcknowledge")} className="-mx-3" />
                {errors.acknowledge && <p role="alert" className="text-xs text-red-600">{errors.acknowledge}</p>}
              </div>
              <SubmitButton variant="danger">{s("deleteSubmit")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
