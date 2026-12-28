import { createClient } from "@/lib/supabase/client";
import { isPushToken } from "./links";
import type { Native } from "./native";

// Remembers only that this phone asked for notifications, and the device
// token so it can be withdrawn. The token identifies the app installation,
// not the person, and gives no access to anything.
const TOKEN_KEY = "sportfo.push-token";

export type PushResult = "on" | "off" | "denied" | "failed";

export function savedPushToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private storage can be off; the switch then reads as off next time.
  }
}

function requestToken(native: Native): Promise<string | null> {
  const push = native.plugins.PushNotifications;
  if (!push) return Promise.resolve(null);
  return new Promise((resolve) => {
    const finish = (token: string | null) => {
      clearTimeout(timer);
      void registered.remove();
      void failed.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 15_000);
    const registered = push.addListener("registration", ({ value }) => finish(isPushToken(value) ? value : null));
    const failed = push.addListener("registrationError", () => finish(null));
    push.register().catch(() => finish(null));
  });
}

/** Call only from a tap: the first call shows the phone's permission prompt. */
export async function enablePush(native: Native): Promise<PushResult> {
  const push = native.plugins.PushNotifications;
  if (!push || !native.hasPush) return "failed";
  try {
    let { receive } = await push.checkPermissions();
    if (receive === "prompt" || receive === "prompt-with-rationale") ({ receive } = await push.requestPermissions());
    if (receive !== "granted") return "denied";
    const token = await requestToken(native);
    if (!token) return "failed";
    const { error } = await createClient().rpc("register_push_device", { p_token: token, p_platform: native.platform });
    if (error) {
      console.error("register_push_device failed:", error.message);
      return "failed";
    }
    saveToken(token);
    return "on";
  } catch {
    return "failed";
  }
}

export async function disablePush(native: Native): Promise<PushResult> {
  const token = savedPushToken();
  try {
    if (token) {
      const { error } = await createClient().rpc("unregister_push_device", { p_token: token });
      if (error) return "failed";
    }
    await native.plugins.PushNotifications?.unregister();
    saveToken(null);
    return "off";
  } catch {
    return "failed";
  }
}

const hasSessionCookie = () => /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);

/** On start and after each page change: renew the token for the signed-in
 *  person, or stop notifications on this phone once they have signed out. */
export async function keepPushInStep(native: Native, isStart: boolean): Promise<void> {
  if (!savedPushToken()) return;
  if (!hasSessionCookie()) {
    // Signed out, so the server can no longer be asked. Dropping the token
    // on the phone stops the previous person's notifications arriving here.
    await native.plugins.PushNotifications?.unregister().catch(() => {});
    saveToken(null);
    return;
  }
  if (!isStart) return;
  const permission = await native.plugins.PushNotifications?.checkPermissions().catch(() => null);
  if (permission?.receive === "granted") await enablePush(native);
  else await disablePush(native);
}
