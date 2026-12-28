export interface EventJsonLdInput {
  title: string;
  description: string | null;
  sport: string;
  startsAt: string;
  endsAt: string;
  status: string;
  isOnline: boolean;
  venueName: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  url: string;
  organiser: { name: string; url: string } | null;
  offers: Array<{ name: string; fee: number; available: boolean }>;
  validFrom: string | null;
}

/** schema.org SportsEvent, serialised safely for an inline script tag. */
export function eventJsonLd(event: EventJsonLdInput): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: event.title,
    description: event.description ?? undefined,
    sport: event.sport,
    startDate: event.startsAt,
    endDate: event.endsAt,
    url: event.url,
    eventStatus: `https://schema.org/${event.status === "cancelled" ? "EventCancelled" : "EventScheduled"}`,
    eventAttendanceMode: `https://schema.org/${event.isOnline ? "OnlineEventAttendanceMode" : "OfflineEventAttendanceMode"}`,
    location: event.isOnline
      ? { "@type": "VirtualLocation", url: event.url }
      : {
          "@type": "Place",
          name: event.venueName ?? event.city ?? undefined,
          address: {
            "@type": "PostalAddress",
            streetAddress: event.address ?? undefined,
            addressLocality: event.city ?? undefined,
            addressRegion: event.state ?? undefined,
            addressCountry: "IN",
          },
        },
    organizer: event.organiser ? { "@type": "Organization", name: event.organiser.name, url: event.organiser.url } : undefined,
    offers: event.offers.map((offer) => ({
      "@type": "Offer",
      name: offer.name,
      price: offer.fee,
      priceCurrency: "INR",
      url: event.url,
      availability: `https://schema.org/${offer.available ? "InStock" : "SoldOut"}`,
      validFrom: event.validFrom ?? undefined,
    })),
  };
  // Organisers write the text, so "</script>" must not end the tag early.
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
