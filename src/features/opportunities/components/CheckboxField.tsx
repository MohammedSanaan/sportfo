import type { ReactNode } from "react";

interface CheckboxFieldProps {
  id?: string; name: string; value?: string; label: ReactNode; hint?: ReactNode; defaultChecked?: boolean; disabled?: boolean; error?: string;
}

/** A full-width, 44px-high checkbox row. */
export function CheckboxField({ id, name, value = "1", label, hint, defaultChecked, disabled, error }: CheckboxFieldProps) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-sm has-disabled:cursor-default">
        <input
          id={id} type="checkbox" name={name} value={value} defaultChecked={defaultChecked} disabled={disabled}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 h-5 w-5 shrink-0 rounded accent-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        />
        <span className="min-w-0">
          <span className="block font-medium break-words text-ink-800">{label}</span>
          {hint && <span className="mt-0.5 block leading-relaxed break-words text-ink-500">{hint}</span>}
        </span>
      </label>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
