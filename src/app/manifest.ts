import type { MetadataRoute } from "next";
import { translate } from "@/i18n/dictionary";

export default function manifest(): MetadataRoute.Manifest {
  const t = (key: string) => translate("en", key);
  return {
    id: "/",
    name: "SportFo",
    short_name: "SportFo",
    description: t("mobileModule.manifestDescription"),
    lang: "en",
    start_url: "/workspace",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["sports", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: t("workspace.nav.messages"), url: "/workspace/messages" },
      { name: t("workspace.nav.calendar"), url: "/workspace/calendar" },
      { name: t("workspace.nav.opportunities"), url: "/opportunities" },
    ],
  };
}
