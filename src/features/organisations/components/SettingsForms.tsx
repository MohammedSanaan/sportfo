"use client";

import { useRef, useState, useTransition } from "react";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { useToast } from "@/components/workspace/Toaster";
import { validateProfilePhoto } from "@/lib/file-validation";
import { deleteProfilePhotoObject, uploadProfilePhoto } from "@/lib/storage/profile-photo";
import { createClient } from "@/lib/supabase/client";
import { setLogoAction, submitVerificationAction, transferOwnershipAction, updatePrivateDetailsAction, updateProfileAction } from "../actions";
import { ORG_KINDS } from "../validation";
import { EvidenceField, type VaultDocument } from "./EvidenceField";
import { ProfileFields, RepresentativeFields, type ProfileValues, type RepresentativeValues } from "./OrgFields";
import { OrgLogo } from "./OrgLogo";
import { useModuleText } from "./use-module-text";

export function LogoForm({ orgId, userId, logoPath }: { orgId: string; userId: string; logoPath: string | null }) {
  const t = useModuleText();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const save = (file: File | null) => start(async () => {
    setError("");
    let path: string | null = null;
    const supabase = createClient();
    if (file) {
      const valid = validateProfilePhoto(file);
      if (valid !== true) return setError(valid);
      const uploaded = await uploadProfilePhoto(supabase, { userId, file });
      if (!uploaded.ok || !uploaded.path) return setError(uploaded.error ?? t("logo.failed"));
      path = uploaded.path;
    }
    const result = await setLogoAction(orgId, path);
    if (result?.ok) return toast(result.message ?? "");
    if (path) await deleteProfilePhotoObject(supabase, path);
    setError(result?.message ?? t("logo.failed"));
  });

  return (
    <div className="flex flex-wrap items-center gap-4" aria-busy={pending}>
      <OrgLogo path={logoPath} size="lg" />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClass("secondary")}>{t(pending ? "logo.saving" : logoPath ? "logo.replace" : "logo.upload")}</button>
          {logoPath && <button type="button" disabled={pending} onClick={() => save(null)} className={buttonClass("quiet")}>{t("logo.remove")}</button>}
        </div>
        <p className="text-xs text-ink-500">{t("logo.hint")}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label={t("logo.upload")}
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) save(file);
        }}
      />
    </div>
  );
}

const NOTE = "rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900";

export function ProfileForm({ orgId, kind, isPublic, isVerified, values }: { orgId: string; kind: string; isPublic: boolean; isVerified: boolean; values: ProfileValues }) {
  const t = useModuleText();
  return (
    <ActionForm action={updateProfileAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="orgId" value={orgId} />
          {isVerified && <p className={NOTE}>{t("settings.rereviewProfile")}</p>}
          <Select id="org-kind" name="kind" label={t("fields.kind")} defaultValue={kind} error={errors.kind} options={ORG_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))} />
          <ProfileFields values={values} errors={errors} />
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="isPublic" defaultChecked={isPublic} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span><span className="font-medium text-ink-800">{t("settings.publicLabel")}</span><span className="mt-0.5 block leading-relaxed text-ink-500">{t("settings.publicHint")}</span></span>
          </label>
          <SubmitButton className="self-start">{t("settings.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function PrivateDetailsForm({ orgId, isVerified, values }: { orgId: string; isVerified: boolean; values: RepresentativeValues }) {
  const t = useModuleText();
  return (
    <ActionForm action={updatePrivateDetailsAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="orgId" value={orgId} />
          {isVerified && <p className={NOTE}>{t("settings.rereviewPrivate")}</p>}
          <RepresentativeFields values={values} errors={errors} />
          <SubmitButton variant="secondary" className="self-start">{t("settings.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function VerificationForm({ orgId, userId, documents, answering }: { orgId: string; userId: string; documents: VaultDocument[]; answering: boolean }) {
  const t = useModuleText();
  return (
    <ActionForm action={submitVerificationAction} className="flex flex-col gap-5">
      <input type="hidden" name="orgId" value={orgId} />
      <EvidenceField userId={userId} documents={documents} />
      <Textarea id="verification-statement" name="statement" label={t(answering ? "verification.answer" : "fields.statement")} optional rows={4} maxLength={4000} />
      <SubmitButton className="self-start">{t(answering ? "verification.sendAnswer" : "verification.submit")}</SubmitButton>
    </ActionForm>
  );
}

export function TransferForm({ orgId, orgSlug, members }: { orgId: string; orgSlug: string; members: Array<{ value: string; label: string }> }) {
  const t = useModuleText();
  return (
    <ActionForm action={transferOwnershipAction} confirm={t("settings.transferConfirm")} className="flex flex-col gap-4 sm:max-w-md">
      {(errors) => (
        <>
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="orgSlug" value={orgSlug} />
          <Select id="new-owner" name="userId" label={t("settings.newOwner")} defaultValue="" placeholder={t("settings.chooseMember")} options={members} error={errors.userId} />
          <SubmitButton variant="danger" className="self-start">{t("settings.transfer")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
