"use client";

import { Input } from "@/components/ui/Input";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { saveDisciplineAction, saveSportAction } from "../actions";

function ActiveSwitch({ defaultChecked }: { defaultChecked: boolean }) {
  const { t } = useTranslation();
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" name="active" defaultChecked={defaultChecked} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
      <span className="text-sm"><span className="font-medium text-ink-900">{t("adminModule.taxonomy.inUse")}</span><span className="mt-0.5 block text-ink-500">{t("adminModule.taxonomy.inUseHint")}</span></span>
    </label>
  );
}

export function SportDialog({ sport, categories }: { sport?: { id: string; name: string; categories: string[]; isActive: boolean }; categories: string[] }) {
  const { t } = useTranslation();
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.taxonomy.${key}`, vars);
  const id = sport?.id ?? "new";
  return (
    <Dialog trigger={sport ? <>{text("edit")}<span className="sr-only"> {sport.name}</span></> : text("add")} triggerVariant={sport ? "secondary" : "primary"} title={sport ? text("editTitle", { name: sport.name }) : text("add")} description={sport ? text("renameNote") : undefined}>
      {(close) => (
        <ActionForm action={saveSportAction} onSuccess={close} resetOnSuccess={!sport} className="flex flex-col gap-5">
          {(errors) => (
            <>
              {sport && <input type="hidden" name="id" value={sport.id} />}
              <Input id={`sport-${id}`} name="name" maxLength={80} defaultValue={sport?.name} label={text("name")} error={errors.name} />
              <fieldset>
                <legend className="text-sm font-medium text-ink-800">{text("categories")}</legend>
                <div className="mt-2 grid max-h-52 gap-x-4 overflow-y-auto rounded-xl border border-border-default px-4 py-2 sm:grid-cols-2">
                  {categories.map((category) => (
                    <label key={category} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-800">
                      <input type="checkbox" name="categories" value={category} defaultChecked={sport?.categories.includes(category)} className="h-5 w-5 shrink-0 accent-brand-600" />{category}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Input id={`category-${id}`} name="newCategory" maxLength={60} optional label={text("newCategory")} />
              <ActiveSwitch defaultChecked={sport?.isActive ?? true} />
              <SubmitButton>{text("save")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function DisciplineDialog({ sportId, discipline }: { sportId: string; discipline?: { id: string; name: string; isActive: boolean } }) {
  const { t } = useTranslation();
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.taxonomy.${key}`, vars);
  return (
    <Dialog trigger={discipline ? <>{text("edit")}<span className="sr-only"> {discipline.name}</span></> : text("addDiscipline")} triggerVariant={discipline ? "secondary" : "primary"} title={discipline ? text("editTitle", { name: discipline.name }) : text("addDiscipline")}>
      {(close) => (
        <ActionForm action={saveDisciplineAction} onSuccess={close} resetOnSuccess={!discipline} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="sportId" value={sportId} />
              {discipline && <input type="hidden" name="id" value={discipline.id} />}
              <Input id={`discipline-${discipline?.id ?? "new"}`} name="name" maxLength={80} defaultValue={discipline?.name} label={text("name")} error={errors.name} />
              <ActiveSwitch defaultChecked={discipline?.isActive ?? true} />
              <SubmitButton>{text("save")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
