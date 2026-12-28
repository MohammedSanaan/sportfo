import { CANONICAL_SPORTS, SPORTS_CATALOG, type SportCatalogEntry } from "../../lib/sports/catalog.ts";

export function sportSlug(sport: string): string {
  return sport.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function findSport(slug: string, catalog = SPORTS_CATALOG): SportCatalogEntry | undefined {
  return catalog.find((entry) => sportSlug(entry.sport) === slug);
}

// Used only when the administrators' list can't be read. Events and formats commonly entered within a sport. Sports missing here
// simply show no disciplines rather than a guess.
const DISCIPLINES: Record<string, string[]> = {
  "Archery": ["Recurve", "Compound", "Indian round"],
  "Artistic Gymnastics": ["Floor", "Vault", "Uneven bars", "Balance beam", "Parallel bars", "Horizontal bar", "Rings", "Pommel horse"],
  "Badminton": ["Singles", "Doubles", "Mixed doubles"],
  "Boxing": ["Amateur", "Professional"],
  "Chess": ["Classical", "Rapid", "Blitz"],
  "Cricket": ["T20", "One-day", "Multi-day"],
  "Cycling – Road": ["Road race", "Time trial", "Criterium"],
  "Cycling – Track": ["Sprint", "Keirin", "Pursuit", "Omnium", "Madison"],
  "Diving": ["Springboard", "Platform", "Synchronised"],
  "Dressage": ["Individual", "Team"],
  "Fencing": ["Foil", "Épée", "Sabre"],
  "Judo": ["Shiai", "Kata"],
  "Karate": ["Kata", "Kumite"],
  "Mallakhamba": ["Pole", "Hanging", "Rope"],
  "Power Lifting": ["Squat", "Bench press", "Deadlift"],
  "Rowing": ["Single sculls", "Double sculls", "Pairs", "Fours", "Eights"],
  "Shooting – Pistol": ["10 m air pistol", "25 m pistol", "50 m pistol"],
  "Shooting – Rifle": ["10 m air rifle", "50 m rifle, 3 positions", "50 m rifle, prone"],
  "Shooting – Shotgun": ["Trap", "Skeet", "Double trap"],
  "Squash": ["Singles", "Doubles"],
  "Swimming": ["Freestyle", "Backstroke", "Breaststroke", "Butterfly", "Individual medley", "Relays", "Open water"],
  "Table Tennis": ["Singles", "Doubles", "Mixed doubles"],
  "Taekwondo": ["Kyorugi", "Poomsae"],
  "Tennis": ["Singles", "Doubles", "Mixed doubles"],
  "Weightlifting": ["Snatch", "Clean and jerk"],
  "Wrestling": ["Freestyle", "Greco-Roman", "Women's wrestling"],
  "Wushu": ["Sanda", "Taolu"],
};

export interface SportDetails extends SportCatalogEntry {
  disciplines: string[];
  /** Catalogue sports in the same family ("Athletics – High Jump" and so on), then the same category. */
  related: SportCatalogEntry[];
}

const family = (sport: string) => (sport.includes(" – ") ? sport.split(" – ")[0] : null);

export function sportDetails(entry: SportCatalogEntry, catalog = SPORTS_CATALOG, disciplines: Record<string, string[]> = DISCIPLINES): SportDetails {
  const own = family(entry.sport);
  const relatives = catalog.filter((other) => other.sport !== entry.sport);
  const sameFamily = own ? relatives.filter((other) => family(other.sport) === own) : [];
  const related = sameFamily.length > 0 ? sameFamily : relatives.filter((other) => other.categories.some((category) => entry.categories.includes(category)));
  return { ...entry, disciplines: disciplines[entry.sport] ?? [], related: related.slice(0, 24) };
}

/** Matches a sport's own name or one of its disciplines. */
export function searchSports(query: string, category: string, catalog = SPORTS_CATALOG, disciplines: Record<string, string[]> = DISCIPLINES): SportCatalogEntry[] {
  const needle = query.trim().toLowerCase();
  return catalog.filter((entry) =>
    entry.sport !== "Others"
    && (!category || entry.categories.includes(category))
    && (!needle || [entry.sport, ...(disciplines[entry.sport] ?? [])].some((name) => name.toLowerCase().includes(needle))));
}

export const UNKNOWN_DISCIPLINE_SPORTS = Object.keys(DISCIPLINES).filter((sport) => !CANONICAL_SPORTS.includes(sport));
