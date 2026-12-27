import { DEFAULT_LOCALE, type Locale } from "./config";
import en, { type Dictionary } from "./translations/en";
import { MODULE_STRINGS } from "./modules";

export type { Dictionary };

export type TFunc = (key: string, vars?: Record<string, string | number>) => string;

const ENGLISH: object = { ...en, ...MODULE_STRINGS };

// English ships with the app because it is the fallback. Every other
// language is fetched only by people reading in it, and must be loaded
// (getServerLocale on the server, LocaleProvider on the client) before
// translate() is called for it.
const LOADERS: Partial<Record<Locale, () => Promise<{ default: object }>>> = {
  hi: () => import("./locales/hi"),
  kn: () => import("./locales/kn"),
  ta: () => import("./locales/ta"),
  te: () => import("./locales/te"),
  ml: () => import("./locales/ml"),
};
const loaded = new Map<Locale, object>([[DEFAULT_LOCALE, ENGLISH]]);
const pending = new Map<Locale, Promise<void>>();

/** The same promise is returned every time, so it is safe to pass to React's use(). */
export function loadLocale(locale: Locale): Promise<void> {
  let promise = pending.get(locale);
  if (!promise) {
    const load = LOADERS[locale];
    promise = !load
      ? Promise.resolve()
      : load().then(
          (strings) => void loaded.set(locale, strings.default),
          (error) => {
            // A dropped connection shouldn't blank the page or retry in a
            // loop: show English until the page is next loaded.
            console.error(`Could not load ${locale} strings:`, error);
            loaded.set(locale, ENGLISH);
          },
        );
    pending.set(locale, promise);
  }
  return promise;
}

export function isLocaleLoaded(locale: Locale): boolean {
  return loaded.has(locale);
}

function getAtPath(dict: object, path: string): unknown {
  return path.split(".").reduce<unknown>((node, segment) => {
    if (node && typeof node === "object" && segment in node) {
      return (node as Record<string, unknown>)[segment];
    }
    return undefined;
  }, dict);
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    key in vars ? String(vars[key]) : match,
  );
}

// English is the fallback for any key missing in another locale (a
// translation dictionary can lag behind new keys added to en.ts without
// ever showing "undefined", a raw key path, or a blank label).
export function translate(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const primary = getAtPath(loaded.get(locale) ?? ENGLISH, key);
  if (typeof primary === "string") return interpolate(primary, vars);

  const fallback = getAtPath(ENGLISH, key);
  if (typeof fallback === "string") return interpolate(fallback, vars);

  // Both the active locale and English are missing this key -- should only
  // happen for a typo'd key path during development. Never render
  // "undefined" or a blank string; the key path itself is at least visible
  // and debuggable.
  return key;
}
