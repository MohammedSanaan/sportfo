"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { createPostAction } from "./actions";
import { PhotoFields } from "./PhotoFields";

interface OrgOption { id: string; name: string; canPostAs: boolean; verified: boolean }

interface PostFormProps {
  meId: string;
  organisations: OrgOption[];
  /** False for a junior without consent for a visible profile. */
  canPostWidely: boolean;
  canSharePhotos: boolean;
  initialLink: string;
}

const KINDS = ["update", "achievement", "opportunity", "event", "support"];

export function PostForm({ meId, organisations, canPostWidely, canSharePhotos, initialLink }: PostFormProps) {
  const { t } = useTranslation();
  const [asOrg, setAsOrg] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const managed = organisations.filter((org) => org.canPostAs);
  const author = managed.find((org) => org.id === asOrg);
  const membersOf = (org: OrgOption) => ({ value: `organisation:${org.id}`, label: t("networkModule.form.members", { org: org.name }) });
  const everyone = { value: "public", label: t("networkModule.form.everyone") };
  const audiences = author
    ? [...(author.verified ? [everyone] : []), membersOf(author)]
    : [...(canPostWidely ? [everyone, { value: "connections", label: t("networkModule.form.connections") }] : []), ...organisations.map(membersOf)];

  return (
    <ActionForm action={createPostAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <Textarea id="body" name="body" rows={6} maxLength={3000} label={t("networkModule.form.body")} helperText={t("networkModule.form.bodyHint")} error={errors.body} />
          <div className="grid gap-5 sm:grid-cols-2">
            {managed.length > 0 && (
              <Select
                id="as-org"
                name="asOrg"
                value={asOrg || "me"}
                onChange={(event) => setAsOrg(event.target.value === "me" ? "" : event.target.value)}
                label={t("networkModule.form.postAs")}
                options={[{ value: "me", label: t("networkModule.form.yourself") }, ...managed.map((org) => ({ value: org.id, label: org.name }))]}
              />
            )}
            <Select
              key={asOrg}
              id="audience"
              name="audience"
              defaultValue={audiences[0]?.value}
              label={t("networkModule.form.audience")}
              helperText={!author && canPostWidely ? t("networkModule.form.connectionsHint") : undefined}
              error={errors.audience}
              options={audiences}
            />
            <Select id="kind" name="kind" defaultValue={initialLink.startsWith("/events") ? "event" : initialLink.startsWith("/opportunities") || initialLink.startsWith("/jobs") ? "opportunity" : "update"} label={t("networkModule.form.kind")} options={KINDS.map((value) => ({ value, label: t(`networkModule.kinds.${value}`) }))} />
          </div>
          {canSharePhotos
            ? <PhotoFields meId={meId} agreedError={errors.agreed} onBusy={setIsBusy} />
            : <p className="text-sm text-ink-500">{t("networkModule.form.noMedia")}</p>}
          <div className="grid gap-5 sm:grid-cols-2">
            <Input id="link" name="link" optional defaultValue={initialLink} label={t("networkModule.form.link")} helperText={t("networkModule.form.linkHint")} error={errors.link} />
            <Input id="link-title" name="linkTitle" optional maxLength={200} label={t("networkModule.form.linkTitle")} />
          </div>
          {!isBusy && <SubmitButton className="self-start">{t("networkModule.form.submit")}</SubmitButton>}
        </>
      )}
    </ActionForm>
  );
}
