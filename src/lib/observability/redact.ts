const PATTERNS: [RegExp, string][] = [
  [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, "[token]"],
  [/\b(?:sk|pk|sb_secret|sb_publishable|rzp|AIza)[-_\w]{12,}/g, "[key]"],
  [/([?&](?:token|code|key|otp|access_token|refresh_token)=)[^&\s"']+/gi, "$1[hidden]"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  [/\+?\d[\d\s-]{8,14}\d/g, "[number]"],
];

/** Removes contact details, tokens and long numbers from text about to be logged. */
export function redact(text: string, maxLength = 500): string {
  const clean = PATTERNS.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
  return clean.length > maxLength ? `${clean.slice(0, maxLength)}…` : clean;
}

/** The path without its query, which can carry search terms or one-time codes. */
export function pathOnly(path: string): string {
  return redact(path.split(/[?#]/, 1)[0], 200);
}
