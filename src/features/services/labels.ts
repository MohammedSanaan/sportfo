import { formatInr } from "@/lib/format-inr";

type T = (key: string, vars?: Record<string, string | number>) => string;

export const priceLabel = (t: T, amount: number, unit: string) =>
  amount === 0 ? t("servicesModule.free") : t(`servicesModule.price.${unit}`, { amount: formatInr(amount) });

export function placeLabel(t: T, listing: { mode: string; city: string | null; state: string | null }): string {
  const place = [listing.city, listing.state].filter(Boolean).join(", ");
  if (listing.mode === "online" || !place) return t("servicesModule.modes.online");
  return listing.mode === "both" ? t("servicesModule.placeOrOnline", { place }) : place;
}

/** Closed requests say how they closed; "Closed" alone explains nothing. */
export const requestStatus = (t: T, request: { status: string; outcome: string | null }) =>
  request.status === "closed" && request.outcome && request.outcome !== "resolved"
    ? { status: request.outcome === "cancelled" ? "cancelled" : "closed", label: t(`servicesModule.outcomes.${request.outcome}`) }
    : { status: request.status, label: t(request.status === "clarification" ? "servicesModule.waitingClient" : `workspace.status.${request.status}`) };
