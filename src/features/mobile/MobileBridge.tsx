"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { WifiOff } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { trackEvent } from "@/lib/analytics/track";
import { openDownload } from "./downloads";
import { backAction, classifyLink, permittedPath } from "./links";
import { getNative } from "./native";
import { keepPushInStep } from "./push";

const LAUNCH_KEY = "sportfo.launch-url";
const STALE_AFTER_MS = 5 * 60_000;
const OPEN_DIALOG = "dialog[open], [role='dialog'][aria-modal='true']";

const STORAGE_ORIGIN = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return null;
  }
})();

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

/** Mounted once in SiteChrome. In a browser it shows the offline notice and
 *  registers the offline page; in the Android/iOS app it also connects back,
 *  deep links, notifications, downloads and session refresh. */
export function MobileBridge() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [nativeOffline, setNativeOffline] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const isOffline = !online || nativeOffline;
  const wasOffline = useRef(false);
  const started = useRef(false);

  useEffect(() => {
    if (isOffline) {
      wasOffline.current = true;
    } else if (wasOffline.current) {
      wasOffline.current = false;
      // Pick up anything missed, including a refreshed session.
      router.refresh();
    }
  }, [isOffline, router]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || getNative() || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    const native = getNative();
    if (!native) return;
    void keepPushInStep(native, !started.current);
    started.current = true;
  }, [pathname]);

  useEffect(() => {
    const native = getNative();
    if (!native) return;
    const { App, Network, PushNotifications, SplashScreen } = native.plugins;
    const listeners: ({ remove: () => Promise<void> } | undefined)[] = [];

    const openPath = (value: unknown, source: "deep_link" | "push") => {
      const path = permittedPath(value, location.origin);
      trackEvent(path ? `${source}_opened` : "deep_link_refused");
      if (path) router.push(path);
    };

    void SplashScreen?.hide().catch(() => {});

    listeners.push(
      App?.addListener("backButton", ({ canGoBack }) => {
        const action = backAction({ hasOpenDialog: Boolean(document.querySelector(OPEN_DIALOG)), canGoBack, pathname: location.pathname });
        if (action === "history") history.back();
        else if (action === "minimise") void App.minimizeApp();
        else {
          const dialog = document.querySelector<HTMLElement>(OPEN_DIALOG);
          const escape = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true });
          (document.activeElement && dialog?.contains(document.activeElement) ? document.activeElement : (dialog ?? document)).dispatchEvent(escape);
          // Native <dialog> closes on a "cancel" event rather than the key itself.
          if (dialog instanceof HTMLDialogElement && dialog.open && dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
        }
      }),
      App?.addListener("appUrlOpen", ({ url }) => openPath(url, "deep_link")),
      PushNotifications?.addListener("pushNotificationActionPerformed", ({ notification }) => {
        const data = notification.data as { url?: unknown; href?: unknown } | null | undefined;
        openPath(data?.url ?? data?.href, "push");
      }),
      Network?.addListener("networkStatusChange", ({ connected }) => setNativeOffline(!connected)),
    );
    Network?.getStatus().then(({ connected }) => setNativeOffline(!connected)).catch(() => {});

    // Opened from a link while the app was closed. The value stays available
    // for the life of the app, so remember that it was used.
    App?.getLaunchUrl()
      .then((launch) => {
        if (!launch?.url || sessionStorage.getItem(LAUNCH_KEY) === launch.url) return;
        sessionStorage.setItem(LAUNCH_KEY, launch.url);
        if (permittedPath(launch.url, location.origin) !== location.pathname + location.search + location.hash) openPath(launch.url, "deep_link");
      })
      .catch(() => {});

    let hiddenAt = 0;
    listeners.push(
      App?.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) router.refresh();
      }),
    );

    const download = async (href: string, name: string | null) => {
      const result = await openDownload(native, href, name);
      if (result !== "done") setNotice(result === "too-large" ? "downloadTooLarge" : "downloadFailed");
    };

    // Links the web view can't handle the way a browser tab would. Outside
    // links are left alone: the shell hands them to the system browser.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link) return;
      const kind = classifyLink(link.href, location.origin, STORAGE_ORIGIN, link.hasAttribute("download"));
      if (kind === "download") {
        event.preventDefault();
        void download(link.href, link.getAttribute("download"));
      } else if (kind === "internal" && link.target === "_blank") {
        const path = permittedPath(link.href, location.origin);
        event.preventDefault();
        if (path) router.push(path);
        else location.assign(link.href);
      }
    };
    document.addEventListener("click", onClick);

    // The same rules for window.open(url).
    const browserOpen = window.open;
    window.open = (url, target, features) => {
      const href = url ? String(url) : "";
      const kind = href ? classifyLink(href, location.origin, STORAGE_ORIGIN) : "ignore";
      if (kind === "download") void download(href, null);
      else if (kind === "internal") location.assign(href);
      else return browserOpen.call(window, url, target, features);
      return null;
    };

    return () => {
      document.removeEventListener("click", onClick);
      window.open = browserOpen;
      listeners.forEach((listener) => void listener?.remove());
    };
  }, [router]);

  const message = isOffline ? t("mobileModule.offlineNotice") : notice ? t(`mobileModule.${notice}`) : null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6"
    >
      {message && (
        <p className="flex max-w-md items-center gap-2.5 rounded-xl bg-navy-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
          {isOffline && <WifiOff aria-hidden className="h-4 w-4 shrink-0" />}
          {message}
        </p>
      )}
    </div>
  );
}
