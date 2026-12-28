"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { todayInIndia } from "@/lib/format-date";
import { VAULT_CATEGORIES } from "../vault-file";
import { findOrganisations, shareDocumentAction, updateDocumentAction } from "../vault-actions";
import { Choice, ChoiceGroup } from "./Choice";

export function DocumentDetailsForm({ id, title, category }: { id: string; title: string; category: string }) {
  const { t } = useTranslation();
  const v = (key: string) => t(`profileModule.vault.${key}`);
  return (
    <ActionForm action={updateDocumentAction} className="flex flex-col gap-4">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Input id="document-title" name="title" required maxLength={160} defaultValue={title} label={v("fileTitle")} error={errors.title} />
          <Select id="document-category" name="category" defaultValue={category} label={v("category")} error={errors.category} options={VAULT_CATEGORIES.map((value) => ({ value, label: v(`categories.${value}`) }))} />
          <SubmitButton variant="secondary" className="w-full sm:w-fit">{t("workspace.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

function OrganisationPicker({ error }: { error?: string }) {
  const { t } = useTranslation();
  const v = (key: string) => t(`profileModule.vault.${key}`);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; items: Awaited<ReturnType<typeof findOrganisations>> } | null>(null);

  useEffect(() => {
    if (query.trim().length < 2) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const items = await findOrganisations(query).catch(() => []);
      if (!stale) setResults({ query, items });
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  return (
    <div className="flex flex-col gap-3">
      <Input id="share-organisation" type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} label={v("findOrganisation")} error={error} />
      <div aria-live="polite">
        {results && query.trim().length >= 2 && (results.items.length === 0
          ? <p className="text-sm text-ink-500">{v("noOrganisations")}</p>
          : (
            <ChoiceGroup key={results.query} legend={v("organisationResults")} className="-mx-3 max-h-56 overflow-y-auto">
              {results.items.map((org) => <Choice key={org.id} type="radio" name="organisation" value={org.id} label={org.name} hint={org.place || undefined} />)}
            </ChoiceGroup>
          ))}
      </div>
    </div>
  );
}

export function ShareDialog({ id }: { id: string }) {
  const { t } = useTranslation();
  const v = (key: string) => t(`profileModule.vault.${key}`);
  const [target, setTarget] = useState<"person" | "organisation">("person");
  return (
    <Dialog trigger={v("share")} triggerVariant="primary" title={v("shareTitle")} description={v("shareDescription")}>
      {(close) => (
        <ActionForm action={shareDocumentAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="id" value={id} />
              <ChoiceGroup legend={v("shareWith")} className="-mx-3 grid grid-cols-2">
                {(["person", "organisation"] as const).map((value) => (
                  <Choice key={value} type="radio" name="with" value={value} checked={target === value} onChange={() => setTarget(value)} label={v(value)} />
                ))}
              </ChoiceGroup>
              {target === "person"
                ? <Input id="share-sportfo-id" name="sportfoId" required placeholder="SF123456" autoCapitalize="characters" autoComplete="off" label={v("sportfoId")} error={errors.sportfoId} />
                : <OrganisationPicker error={errors.organisation} />}
              <Input id="share-reason" name="reason" required maxLength={200} label={v("reason")} helperText={v("reasonHint")} error={errors.reason} />
              <Input id="share-expires" name="expires" type="date" min={todayInIndia()} optional label={v("expires")} helperText={v("expiresHint")} error={errors.expires} />
              <SubmitButton>{v("share")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
