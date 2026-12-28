"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useSports } from "@/lib/sports/SportsProvider";
import { applyForAccessAction } from "../actions";
import { useTalentStrings } from "../use-talent-strings";
import { Choice, FieldGroup } from "./fields";
import { X } from "lucide-react";

export function AccessForm({ roles, documents }: { roles: ("scout" | "assessor")[]; documents: { path: string; title: string }[] }) {
  const { options: sportOptions } = useSports();
  const { m } = useTalentStrings();
  const [sports, setSports] = useState<string[]>([]);
  const clearSports = useCallback(() => setSports([]), []);
  return (
    <ActionForm action={applyForAccessAction} resetOnSuccess onSuccess={clearSports} className="flex flex-col gap-7">
      {(errors) => (
        <>
          <FieldGroup legend={m("access.role")} className="sm:grid-cols-2">
            {roles.map((role, index) => (
              <Choice key={role} type="radio" name="role" required value={role} defaultChecked={index === 0} label={m(`access.roles.${role}`)} hint={m(`access.roleHints.${role}`)} />
            ))}
          </FieldGroup>
          <div>
            {/* Named "sports" only when empty so a failed submit can focus it. */}
            <Select id="access-sport" name={sports.length ? undefined : "sports"} label={m("access.sports")} helperText={m("access.sportsHint")} error={errors.sports} placeholder={m("access.addSport")} value=""
              options={sportOptions.filter((option) => !sports.includes(option.value))}
              onChange={(event) => { const { value } = event.target; setSports((now) => (now.length < 10 ? [...now, value] : now)); }} />
            {sports.length > 0 && (
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {sports.map((sport) => (
                  <li key={sport}>
                    <input type="hidden" name="sports" value={sport} />
                    <button type="button" onClick={() => setSports((now) => now.filter((item) => item !== sport))} aria-label={m("access.removeSport", { sport })}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-50 px-3.5 text-sm font-medium text-brand-800 hover:bg-brand-100 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none">
                      {sport}<X aria-hidden className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Input id="access-org" name="organisation" optional maxLength={160} label={m("access.organisation")} />
          <Textarea id="access-credentials" name="credentials" required minLength={20} maxLength={2000} label={m("access.credentials")} helperText={m("access.credentialsHint")} error={errors.credentials} />
          <Textarea id="access-experience" name="experience" required minLength={20} maxLength={2000} label={m("access.experience")} helperText={m("access.experienceHint")} error={errors.experience} />
          <FieldGroup legend={m("access.evidence")} hint={m("access.evidenceHint")} error={errors.evidence}>
            {documents.map((document) => <Choice key={document.path} name="evidence" value={document.path} label={document.title} />)}
            <Link href="/workspace/vault" className="w-fit rounded text-sm font-semibold text-brand-700 hover:underline">{m(documents.length ? "access.addDocument" : "access.addFirstDocument")}</Link>
          </FieldGroup>
          <SubmitButton className="self-start">{m("access.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
