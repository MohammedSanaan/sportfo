interface KpiCardsProps {
  today: number;
  week: number;
  month: number;
  year: number;
  labels: { today: string; week: string; month: string; year: string };
}

// Fixed periods, always computed in Asia/Kolkata by admin_registration_kpis
// -- unaffected by the time range filter below, which only scopes the
// trend/breakdown/table.
export function KpiCards({ today, week, month, year, labels }: KpiCardsProps) {
  const figures = [
    { label: labels.today, value: today },
    { label: labels.week, value: week },
    { label: labels.month, value: month },
    { label: labels.year, value: year },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border-default bg-border-default lg:grid-cols-4">
      {figures.map((figure) => (
        <div key={figure.label} className="bg-surface px-5 py-4">
          <dt className="text-sm text-ink-500">{figure.label}</dt>
          <dd className="mt-1 text-2xl font-semibold text-ink-900 tabular-nums">{figure.value.toLocaleString("en-IN")}</dd>
        </div>
      ))}
    </dl>
  );
}
