import { cn } from "@/lib/cn";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<StatusTone, string> = {
  neutral: "bg-slate-100 text-ink-600",
  info: "bg-brand-50 text-brand-700",
  success: "bg-emerald-50 text-emerald-800",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-700",
};

// Statuses used across modules, so the same word always looks the same.
const TONE_BY_STATUS: Record<string, StatusTone> = {
  draft: "neutral", archived: "neutral", withdrawn: "neutral", closed: "neutral", expired: "neutral", unverified: "neutral", dismissed: "neutral", paused: "neutral",
  submitted: "info", under_review: "info", in_review: "info", new: "info", invited: "info", open: "info", interview: "info", in_progress: "info", investigating: "info",
  published: "success", verified: "success", approved: "success", active: "success", accepted: "success", confirmed: "success", completed: "success", granted: "success", shortlisted: "success", actioned: "success",
  pending: "warning", clarification: "warning", waitlisted: "warning", disputed: "warning",
  rejected: "danger", revoked: "danger", removed: "danger", suspended: "danger", cancelled: "danger",
};

export function StatusPill({ status, label, tone, className }: { status: string; label: string; tone?: StatusTone; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", TONES[tone ?? TONE_BY_STATUS[status] ?? "neutral"], className)}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}
