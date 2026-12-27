import { permanentRedirect } from "next/navigation";

// The athlete-only dashboard became the role-aware workspace home. Kept so
// existing bookmarks and the app's older links still land somewhere useful.
export default function DashboardPage() {
  permanentRedirect("/workspace");
}
