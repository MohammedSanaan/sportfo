export default function MessagesLoading() {
  return (
    <div aria-hidden className="flex flex-1 animate-pulse flex-col gap-4 p-5 motion-reduce:animate-none">
      <div className="h-10 w-56 rounded-xl bg-slate-200/70" />
      <div className="mt-6 h-14 w-2/3 rounded-2xl bg-slate-200/50" />
      <div className="ml-auto h-14 w-1/2 rounded-2xl bg-slate-200/50" />
      <div className="h-14 w-3/5 rounded-2xl bg-slate-200/50" />
    </div>
  );
}
