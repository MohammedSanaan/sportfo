export default function WorkspaceLoading() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-7 motion-reduce:animate-none">
      <div className="h-9 w-64 max-w-full rounded-xl bg-slate-200/70" />
      <div className="h-32 rounded-2xl bg-slate-200/50" />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="h-44 rounded-2xl bg-slate-200/50" />
        <div className="h-44 rounded-2xl bg-slate-200/50" />
      </div>
    </div>
  );
}
