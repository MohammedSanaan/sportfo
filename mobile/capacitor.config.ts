import type { CapacitorConfig } from "@capacitor/cli";
import { readAppConfig } from "./app-config.mjs";

const app = readAppConfig();

const config: CapacitorConfig = {
  appId: app.appId,
  appName: "SportFo",
  // Holds only the "can't connect" page. The product itself is always the
  // deployed web app, so there is one UI and one set of rules.
  webDir: "www",
  backgroundColor: "#f7f9fc",
  loggingBehavior: "debug",
  // Lets the web app recognise the shell and its version.
  appendUserAgent: `SportFoApp/${app.version}${app.push ? " SportFoPush" : ""}`,
  server: {
    url: app.origin,
    cleartext: app.insecure,
    // Capacitor also exposes the native bridge to every host listed here, so
    // this stays empty unless SportFo runs a second host. All other links
    // leave the app and open in the system browser.
    allowNavigation: app.allowedHosts,
    errorPath: "error.html",
  },
  android: { allowMixedContent: false, minWebViewVersion: 111 },
  ios: { contentInset: "always", limitsNavigationsToAppBoundDomains: false },
  plugins: {
    // The session lives in the WebView's own cookie store, exactly as in a
    // browser. Neither of these native overrides is needed.
    CapacitorCookies: { enabled: false },
    CapacitorHttp: { enabled: false },
    // The web app hides the splash as soon as it is interactive; this is the
    // longest it can stay if the page is slow.
    SplashScreen: { launchShowDuration: 3000, launchAutoHide: true, backgroundColor: "#ffffff", showSpinner: false },
    PushNotifications: { presentationOptions: ["badge", "sound", "banner", "list"] },
    SystemBars: { insetsHandling: "native", style: "LIGHT" },
    StatusBar: { style: "LIGHT", overlaysWebView: false, backgroundColor: "#ffffff" },
  },
};

export default config;
