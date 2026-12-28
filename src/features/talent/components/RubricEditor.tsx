"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { useSports } from "@/lib/sports/SportsProvider";
import { saveRubricAction } from "../actions";
import type { RubricCriterion } from "../rubric";
import { useTalentStrings } from "../use-talent-strings";

type Draft = RubricCriterion & { uid: number };
interface RubricEditorProps { orgId?: string; orgSlug?: string; rubric?: { id: string; name: string; sport: string; description: string | null; criteria: RubricCriterion[] } }

export function RubricEditor({ orgId, orgSlug, rubric }: RubricEditorProps) {
  const { options: sportOptions } = useSports();
  const { m } = useTalentStrings();
  const nextUid = useRef(rubric?.criteria.length ?? 1);
  const starterLevels = () => (["one", "two", "three"] as const).map((key) => ({ label: m(`rubric.starter.${key}`), description: "" }));
  const [criteria, setCriteria] = useState<Draft[]>(() => rubric
    ? rubric.criteria.map((criterion, uid) => ({ ...criterion, uid }))
    : [{ uid: 0, key: "", name: "", description: "", levels: starterLevels() }]);
  const change = (uid: number, patch: Partial<RubricCriterion>) => setCriteria((now) => now.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
  const add = () => {
    const uid = nextUid.current++;
    setCriteria((now) => [...now, { uid, key: "", name: "", description: "", levels: starterLevels() }]);
  };

  return (
    <ActionForm action={saveRubricAction} className="flex flex-col gap-8">
      {(errors) => (
        <>
          <input type="hidden" name="rubricId" value={rubric?.id ?? ""} />
          <input type="hidden" name="orgId" value={orgId ?? ""} />
          <input type="hidden" name="orgSlug" value={orgSlug ?? ""} />
          <input type="hidden" name="criteria" value={JSON.stringify(criteria.map(({ key, name, description, levels }) => ({ key, name, description, levels })))} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input id="rubric-name" name="name" required maxLength={120} defaultValue={rubric?.name} label={m("rubric.name")} error={errors.name} />
            {rubric ? <input type="hidden" name="sport" value={rubric.sport} />
              : <Select id="rubric-sport" name="sport" required defaultValue="" label={m("rubric.sport")} placeholder={m("rubric.chooseSport")} options={sportOptions} error={errors.sport} helperText={m("rubric.sportHint")} />}
            <div className="sm:col-span-2">
              <Textarea id="rubric-description" name="description" optional rows={2} maxLength={1000} defaultValue={rubric?.description ?? ""} label={m("rubric.description")} />
            </div>
          </div>

          <ol className="flex flex-col divide-y divide-border-default border-y border-border-default">
            {criteria.map((criterion, index) => (
              <li key={criterion.uid} className="py-7">
                <fieldset className="flex flex-col gap-5">
                  <legend className="sr-only">{m("rubric.criterionNumber", { number: index + 1 })}</legend>
                  <div className="flex items-center justify-between gap-3">
                    <p aria-hidden className="text-base font-semibold text-ink-900">{m("rubric.criterionNumber", { number: index + 1 })}</p>
                    {criteria.length > 1 && (
                      <button type="button" className={buttonClass("quiet", "-mr-3 px-3")} onClick={() => setCriteria((now) => now.filter((item) => item.uid !== criterion.uid))}>
                        {m("rubric.removeCriterion")}<span className="sr-only"> {index + 1}</span>
                      </button>
                    )}
                  </div>
                  <Input id={`c-${criterion.uid}-name`} required minLength={2} maxLength={80} value={criterion.name} onChange={(event) => change(criterion.uid, { name: event.target.value })} label={m("rubric.criterionName")} placeholder={m("rubric.criterionExample")} />
                  <Input id={`c-${criterion.uid}-description`} optional maxLength={400} value={criterion.description} onChange={(event) => change(criterion.uid, { description: event.target.value })} label={m("rubric.criterionDescription")} />
                  <div>
                    <p className="text-sm font-medium text-ink-800">{m("rubric.levels")}</p>
                    <p className="mt-1 text-sm text-ink-500">{m("rubric.levelsHint")}</p>
                    <ol className="mt-3 flex flex-col gap-4">
                      {criterion.levels.map((level, at) => {
                        const setLevel = (patch: Partial<typeof level>) => change(criterion.uid, { levels: criterion.levels.map((item, i) => (i === at ? { ...item, ...patch } : item)) });
                        return (
                          <li key={at} className="grid gap-3 sm:grid-cols-[11rem_1fr]">
                            <Input id={`c-${criterion.uid}-l${at}`} required minLength={2} maxLength={40} value={level.label} onChange={(event) => setLevel({ label: event.target.value })} label={m("rubric.levelName", { number: at + 1 })} />
                            <Input id={`c-${criterion.uid}-d${at}`} required minLength={5} maxLength={400} value={level.description} onChange={(event) => setLevel({ description: event.target.value })} label={m("rubric.levelDescription", { number: at + 1 })} />
                          </li>
                        );
                      })}
                    </ol>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {criterion.levels.length < 6 && <button type="button" className={buttonClass("quiet", "-ml-3 px-3")} onClick={() => change(criterion.uid, { levels: [...criterion.levels, { label: "", description: "" }] })}>{m("rubric.addLevel")}</button>}
                      {criterion.levels.length > 2 && <button type="button" className={buttonClass("quiet", "px-3")} onClick={() => change(criterion.uid, { levels: criterion.levels.slice(0, -1) })}>{m("rubric.removeLevel")}</button>}
                    </div>
                  </div>
                </fieldset>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2.5">
            <SubmitButton>{m("rubric.save")}</SubmitButton>
            {criteria.length < 12 && <button type="button" onClick={add} className={buttonClass("secondary")}><Plus aria-hidden className="h-4 w-4" />{m("rubric.addCriterion")}</button>}
          </div>
        </>
      )}
    </ActionForm>
  );
}
