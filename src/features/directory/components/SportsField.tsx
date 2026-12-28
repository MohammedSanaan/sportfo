"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { FieldShell } from "@/components/ui/FieldShell";
import { useTranslation } from "@/i18n/LocaleProvider";
import { useSports } from "@/lib/sports/SportsProvider";

interface SportsFieldProps {
  label: string;
  helperText?: string;
  defaultValue?: string[];
  max?: number;
  /** Form field name; one hidden input per chosen sport. */
  name?: string;
}

const EMPTY: string[] = [];

/** Pick several sports: type to search the catalogue, then remove any with its own button. */
export function SportsField({ label, helperText, defaultValue = EMPTY, max = 20, name = "sports" }: SportsFieldProps) {
  const { catalog } = useSports();
  const { t } = useTranslation();
  const id = useId();
  const [sports, setSports] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const full = sports.length >= max;

  function add(value: string) {
    const typed = value.trim().toLowerCase();
    if (!typed) return;
    const match = catalog.find((entry) => entry.sport.toLowerCase() === typed)?.sport;
    if (!match) return setError(t("organisationsModule.sportsField.unknown"));
    setSports((current) => (current.includes(match) ? current : [...current, match]));
    setQuery("");
    setError("");
  }

  return (
    <FieldShell label={label} htmlFor={id} helperText={full ? t("organisationsModule.sportsField.full", { max }) : helperText} error={error} optional>
      <div className="flex gap-2">
        <input
          id={id}
          list={`${id}-list`}
          value={query}
          disabled={full}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={t("organisationsModule.sportsField.placeholder")}
          onChange={(event) => {
            setError("");
            // Picking from the list replaces the whole value at once; typing
            // "Golf" on the way to a longer name must not be cut short.
            const type = (event.nativeEvent as InputEvent).inputType;
            if (type === undefined || type === "insertReplacementText") add(event.target.value);
            else setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add(query);
          }}
          className="h-12 w-full min-w-0 rounded-xl border border-border-default bg-surface px-3.5 text-sm text-ink-900 transition-colors placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
        />
        <button type="button" disabled={full} onClick={() => add(query)} className={buttonClass("secondary", "h-12")}>
          {t("organisationsModule.sportsField.add")}
        </button>
      </div>
      <datalist id={`${id}-list`}>
        {catalog.filter(({ sport }) => !sports.includes(sport)).map(({ sport }) => <option key={sport} value={sport} />)}
      </datalist>
      {sports.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2">
          {sports.map((sport) => (
            <li key={sport} className="flex items-center rounded-full bg-surface-muted pl-3.5 text-sm text-ink-800">
              <input type="hidden" name={name} value={sport} />
              {sport}
              <button
                type="button"
                onClick={() => setSports((current) => current.filter((item) => item !== sport))}
                aria-label={t("organisationsModule.sportsField.remove", { sport })}
                className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:text-ink-900"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </FieldShell>
  );
}
