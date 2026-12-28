"use client";

import { startTransition, useActionState } from "react";
import { Select } from "@/components/ui/Select";
import { Dialog } from "@/components/workspace/Dialog";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format-date";
import { createInviteAction } from "../actions";
import { RELATIONSHIPS } from "../purposes";
import { CodeCard } from "./CodeCard";

/** For a junior inviting a guardian, or an adult inviting a child. */
export function InviteDialog({ isMinor, variant }: { isMinor: boolean; variant?: "primary" | "secondary" }) {
  const { t, locale } = useTranslation();
  const [result, submit, isPending] = useActionState(createInviteAction, null);
  const key = isMinor ? "guardians" : "children";
  const title = t(isMinor ? "guardianModule.guardians.invite" : "guardianModule.children.add");
  return (
    <Dialog trigger={title} triggerVariant={variant} title={title} description={t(isMinor ? "guardianModule.guardians.inviteDescription" : "guardianModule.children.addDescription")}>
      {() => (
        <form
          action={submit}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            startTransition(() => submit(data));
          }}
          className="flex flex-col gap-4"
        >
          {!isMinor && (
            <Select id="invite-relationship" name="relationship" required defaultValue="" label={t("guardianModule.children.relationship")}
              options={RELATIONSHIPS.map((value) => ({ value, label: t(`guardianModule.relationships.${value}`) }))} />
          )}
          {result?.code && result.expiresAt && (
            <CodeCard key={result.code} label={t("guardianModule.code.label")} value={result.code} copyLabel={t("guardianModule.code.copy")} copiedLabel={t("guardianModule.code.copied")}
              note={`${t("guardianModule.code.expires", { date: formatDateTime(result.expiresAt, locale) })}${isMinor ? ` ${t("guardianModule.code.replaces")}` : ""}`} />
          )}
          {result && !result.ok && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{result.message}</p>}
          <button type="submit" disabled={isPending} className={buttonClass(result?.code ? "secondary" : "primary")}>{t(`guardianModule.${key}.create`)}</button>
        </form>
      )}
    </Dialog>
  );
}
