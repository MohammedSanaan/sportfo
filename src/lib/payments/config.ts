// Payment collection is the one deliberately unfinished integration: the
// business is still waiting for its Razorpay link. Set
// NEXT_PUBLIC_RAZORPAY_PAYMENT_LINK (a https://rzp.io or
// https://pages.razorpay.com link) and every PaymentPanel switches from
// "opening soon" to a working button. No page needs to change.
const ALLOWED_HOSTS = ["rzp.io", "razorpay.com", "razorpay.me"];

export function parsePaymentLink(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const trusted = ALLOWED_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
    return url.protocol === "https:" && trusted ? url.toString() : null;
  } catch {
    return null;
  }
}

export function getPaymentLink(): string | null {
  return parsePaymentLink(process.env.NEXT_PUBLIC_RAZORPAY_PAYMENT_LINK);
}
