"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { useTranslation } from "@/i18n/LocaleProvider";

interface Option { value: string; label: string }

interface CheckGroupProps {
  name: string;
  legend: string;
  options: Option[];
  defaultValues?: string[];
  helperText?: string;
  error?: string;
}

/** Visible checkboxes for short lists where people should see every choice. */
export function CheckGroup({ name, legend, options, defaultValues = [], helperText, error }: CheckGroupProps) {
  const id = useId();
  return (
    <fieldset aria-describedby={error || helperText ? `${id}-hint` : undefined}>
      <legend className="text-sm font-medium text-ink-800">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-border-default bg-surface px-3.5 text-sm text-ink-800 transition-colors hover:border-border-strong has-checked:border-brand-500 has-checked:bg-brand-50 has-focus-visible:ring-2 has-focus-visible:ring-brand-500">
            <input type="checkbox" name={name} value={option.value} defaultChecked={defaultValues.includes(option.value)} className="h-4 w-4 accent-brand-600" />
            {option.label}
          </label>
        ))}
      </div>
      {(error || helperText) && <p id={`${id}-hint`} role={error ? "alert" : undefined} className={error ? "mt-1.5 text-xs text-red-600" : "mt-1.5 text-xs text-ink-500"}>{error ?? helperText}</p>}
    </fieldset>
  );
}

interface TagPickerProps {
  name: string;
  label: string;
  placeholder: string;
  options: Option[];
  defaultValues?: string[];
  helperText?: string;
}

/** Pick several from a long list; each choice is a removable tag. */
export function TagPicker({ name, label, placeholder, options, defaultValues = [], helperText }: TagPickerProps) {
  const { t } = useTranslation();
  const id = useId();
  const [chosen, setChosen] = useState(defaultValues);
  return (
    <div className="flex flex-col gap-2.5">
      <Select
        id={id}
        label={label}
        optional
        helperText={helperText}
        placeholder={placeholder}
        value=""
        onChange={(event) => { const { value } = event.target; setChosen((current) => [...current, value]); }}
        options={options.filter((option) => !chosen.includes(option.value))}
      />
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {chosen.map((value) => (
            <li key={value}>
              <input type="hidden" name={name} value={value} />
              <button
                type="button"
                onClick={() => setChosen((current) => current.filter((item) => item !== value))}
                aria-label={t("servicesModule.form.removeItem", { item: options.find((option) => option.value === value)?.label ?? value })}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-muted px-3.5 text-sm font-medium text-ink-800 hover:bg-slate-200"
              >
                {options.find((option) => option.value === value)?.label ?? value}
                <X aria-hidden className="h-3.5 w-3.5 text-ink-500" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
