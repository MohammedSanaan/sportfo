"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Paperclip } from "lucide-react";
import { Dialog } from "@/components/workspace/Dialog";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";

export interface VaultDocument { id: string; title: string }

const MAX_DOCUMENTS = 5;

interface AttachDialogProps { documents: VaultDocument[]; selected: VaultDocument[]; onChange: (documents: VaultDocument[]) => void }

/** Picks from the member's own document vault. */
export function AttachDialog({ documents, selected, onChange }: AttachDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      trigger={<><Paperclip aria-hidden className="h-5 w-5" /><span className="sr-only">{t("messagesModule.attach.button")}</span></>}
      triggerVariant="quiet"
      triggerClassName="w-11 shrink-0 px-0!"
      title={t("messagesModule.attach.title")}
      description={t("messagesModule.attach.description")}
    >
      {(close) => documents.length === 0 ? (
        <p className="text-sm text-ink-500">
          {t("messagesModule.attach.empty")}{" "}
          <Link href="/workspace/vault" className="font-semibold text-brand-700 underline underline-offset-2">{t("messagesModule.attach.goToVault")}</Link>
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const chosen = new Set(new FormData(event.currentTarget).getAll("document").map(String));
            if (chosen.size > MAX_DOCUMENTS) return setError(t("messagesModule.attach.limit"));
            setError(null);
            onChange(documents.filter((document) => chosen.has(document.id)));
            close();
          }}
          className="flex flex-col gap-4"
        >
          <ul className="max-h-72 divide-y divide-border-default overflow-y-auto">
            {documents.map((document) => (
              <li key={document.id}>
                <label htmlFor={`${id}-${document.id}`} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-sm font-medium text-ink-800">
                  <input id={`${id}-${document.id}`} type="checkbox" name="document" value={document.id} defaultChecked={selected.some((s) => s.id === document.id)} className="h-5 w-5 shrink-0 accent-brand-600" />
                  <span className="min-w-0 break-words">{document.title}</span>
                </label>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
          <button type="submit" className={buttonClass()}>{t("messagesModule.attach.done")}</button>
        </form>
      )}
    </Dialog>
  );
}
