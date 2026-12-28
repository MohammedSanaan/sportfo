import type { ReactNode } from "react";

/** Label and value pairs. Rows without a value are left out. */
export function Facts({ items }: { items: Array<[label: string, value: ReactNode]> }) {
  return (
    <dl className="divide-y divide-border-default">
      {items.filter(([, value]) => value !== null && value !== undefined && value !== "").map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-sm text-ink-500">{label}</dt>
          <dd className="min-w-0 text-sm font-medium break-words text-ink-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LoadError({ message }: { message: string }) {
  return <p role="alert" className="rounded-2xl bg-red-50 px-5 py-4 text-sm font-medium text-red-700">{message}</p>;
}
