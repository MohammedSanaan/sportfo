// The whole surface SportFo uses of the Android/iOS shell. Capacitor puts
// these functions on the page before it loads; in a browser they don't exist
// and getNative() returns null. Nothing here ever carries a session token.

interface Listener { remove: () => Promise<void> }

export interface NativePlugins {
  App?: {
    addListener(event: "backButton", listener: (event: { canGoBack: boolean }) => void): Listener;
    addListener(event: "appUrlOpen", listener: (event: { url: string }) => void): Listener;
    addListener(event: "appStateChange", listener: (event: { isActive: boolean }) => void): Listener;
    getLaunchUrl(): Promise<{ url: string } | undefined>;
    minimizeApp(): Promise<void>;
  };
  Network?: {
    addListener(event: "networkStatusChange", listener: (status: { connected: boolean }) => void): Listener;
    getStatus(): Promise<{ connected: boolean }>;
  };
  PushNotifications?: {
    addListener(event: "registration", listener: (token: { value: string }) => void): Listener;
    addListener(event: "registrationError", listener: (error: { error: string }) => void): Listener;
    addListener(event: "pushNotificationActionPerformed", listener: (action: { notification: { data?: unknown } }) => void): Listener;
    checkPermissions(): Promise<{ receive: string }>;
    requestPermissions(): Promise<{ receive: string }>;
    register(): Promise<void>;
    unregister(): Promise<void>;
  };
  Filesystem?: {
    writeFile(options: { path: string; data: string; directory: "CACHE"; recursive: boolean }): Promise<{ uri: string }>;
    rmdir(options: { path: string; directory: "CACHE"; recursive: boolean }): Promise<void>;
  };
  Share?: { share(options: { files: string[]; dialogTitle?: string }): Promise<unknown> };
  SplashScreen?: { hide(): Promise<void> };
}

export interface Native {
  platform: "android" | "ios";
  plugins: NativePlugins;
  /** The installed build was made with push credentials. */
  hasPush: boolean;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: NativePlugins;
}

export function getNative(): Native | null {
  if (typeof window === "undefined" || window.top !== window.self) return null;
  const capacitor = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!capacitor?.isNativePlatform?.() || !capacitor.Plugins) return null;
  const platform = capacitor.getPlatform?.();
  if (platform !== "android" && platform !== "ios") return null;
  return {
    platform,
    plugins: capacitor.Plugins,
    hasPush: Boolean(capacitor.Plugins.PushNotifications) && / SportFoPush\b/.test(navigator.userAgent),
  };
}
