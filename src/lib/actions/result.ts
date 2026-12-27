// Shared result shape for every Server Action used with ActionForm.
export type ActionResult = {
  ok: boolean;
  message?: string;
  /** Keyed by form field name. */
  fieldErrors?: Record<string, string>;
  /** Client-side navigation after success. Same-origin paths only. */
  redirectTo?: string;
} | null;

// RPCs raise P0001 (and 42501/P0002 for access problems) with a message
// written for the person using the app. Anything else is an internal
// failure whose text must never reach the page.
const USER_FACING_CODES = new Set(["P0001", "P0002", "42501", "28000"]);

export function actionError(
  context: string,
  error: { code?: string; message?: string } | null | undefined,
  fallback = "Something went wrong. Please try again.",
): NonNullable<ActionResult> {
  console.error(`${context} failed:`, error);
  const isRlsText = error?.message?.includes("row-level security") || error?.message?.includes("permission denied");
  if (error?.code && USER_FACING_CODES.has(error.code) && error.message && !isRlsText) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: isRlsText ? "You don't have permission to do that." : fallback };
}

export const text = (form: FormData, key: string): string => String(form.get(key) ?? "").trim();
export const optionalText = (form: FormData, key: string): string | null => text(form, key) || null;
export const list = (form: FormData, key: string): string[] =>
  form.getAll(key).map(String).map((v) => v.trim()).filter(Boolean);
