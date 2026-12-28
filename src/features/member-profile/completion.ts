// How much of a registration is filled in. This is about completeness
// only: it never reads or implies verification.
export interface CompletionItem {
  key: string;
  done: boolean;
}

const filled = (value: unknown): boolean => {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "number") return true;
  return typeof value === "string" && value.trim() !== "";
};

export function completionPercent(items: CompletionItem[]): number {
  if (items.length === 0) return 0;
  return Math.round((items.filter((item) => item.done).length / items.length) * 100);
}

export function roleCompletion(fieldIds: string[], values: Record<string, unknown>): CompletionItem[] {
  return fieldIds.map((key) => ({ key, done: filled(values[key]) }));
}

export function athleteCompletion(
  profile: Record<string, unknown>,
  sport: Record<string, unknown> | null,
  achievementCount: number,
): CompletionItem[] {
  const all = (...keys: string[]) => keys.every((key) => filled(profile[key]));
  return [
    { key: "personal", done: all("full_name", "date_of_birth", "gender", "nationality") },
    { key: "location", done: all("country", "city") },
    { key: "contact", done: filled(profile.mobile_number) || filled(profile.email) },
    { key: "sport", done: filled(sport?.primary_sport) && filled(sport?.skill_level) },
    { key: "photo", done: filled(profile.profile_photo_path) },
    { key: "bio", done: filled(profile.short_bio) },
    { key: "achievement", done: achievementCount > 0 },
  ];
}
