import Link from "next/link";
import { BadgeCheck, Star } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";
import { placeLabel, priceLabel } from "../labels";
import type { Database } from "@/types/supabase";

type Row = Database["public"]["Functions"]["search_services"]["Returns"][number];

export async function ServiceRow({ service }: { service: Row }) {
  const { t } = await getServerTranslations();
  return (
    <li className="relative px-5 py-5 transition-colors hover:bg-surface-muted sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink-900">
            <Link href={`/services/${service.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{service.title}</Link>
          </h2>
          <p className="mt-1 text-sm text-ink-600">{service.provider_name}</p>
          <p className="mt-1 text-sm text-ink-500">{t(`servicesModule.categories.${service.category}`)} · {placeLabel(t, service)}</p>
          {service.verified_credentials.length > 0 && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-emerald-800">
              <BadgeCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("servicesModule.credentialVerified", { name: service.verified_credentials.join(", ") })}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-baseline justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
          <p className="text-sm font-semibold text-ink-900 tabular-nums">{priceLabel(t, service.price_inr, service.price_unit)}</p>
          {service.rating_count > 0 && (
            <p className="flex items-center gap-1 text-sm text-ink-600 tabular-nums">
              <Star aria-hidden className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {t("servicesModule.ratingCount", { rating: service.rating, count: service.rating_count })}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
