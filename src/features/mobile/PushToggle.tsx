"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { trackEvent } from "@/lib/analytics/track";
import { cn } from "@/lib/cn";
import { getNative, type Native } from "./native";
import { disablePush, enablePush, savedPushToken } from "./push";

/** The phone's own notification switch. Renders only inside the app. */
export function PushToggle() {
  const { t } = useTranslation();
  const [native, setNative] = useState<Native | null>(null);
  const [isOn, setIsOn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const found = getNative();
    if (!found?.hasPush) return;
    // Known only after mounting: the server can't see the app.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNative(found);
    setIsOn(savedPushToken() !== null);
  }, []);

  if (!native) return null;

  const toggle = () =>
    startTransition(async () => {
      const result = isOn ? await disablePush(native) : await enablePush(native);
      if (result === "on" || result === "off") {
        setIsOn(result === "on");
        setMessage(null);
        trackEvent(result === "on" ? "push_turned_on" : "push_turned_off");
      } else {
        setMessage(result === "denied" ? "pushDenied" : "pushFailed");
      }
    });

  return (
    <section className="flex items-start justify-between gap-6 rounded-2xl border border-border-default bg-surface p-5">
      <div className="min-w-0">
        <h2 id="push-title" className="text-base font-semibold text-ink-900">{t("mobileModule.pushTitle")}</h2>
        <p id="push-description" className="mt-1 text-sm leading-relaxed text-ink-500">{t("mobileModule.pushDescription")}</p>
        <p role="status" className="text-sm text-red-700 not-empty:mt-2">{message && t(`mobileModule.${message}`)}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-labelledby="push-title"
        aria-describedby="push-description"
        disabled={isPending}
        onClick={toggle}
        className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none disabled:opacity-60"
      >
        <span aria-hidden className={cn("flex h-7 w-12 items-center rounded-full p-0.5 transition-colors duration-150", isOn ? "bg-brand-600" : "bg-slate-400")}>
          <span className={cn("h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-150 motion-reduce:transition-none", isOn && "translate-x-5")} />
        </span>
      </button>
    </section>
  );
}
