import { Building2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";

const SIZES = { sm: "h-11 w-11 rounded-xl", md: "h-14 w-14 rounded-2xl", lg: "h-20 w-20 rounded-2xl" };

export function OrgLogo({ path, size = "sm", className }: { path: string | null; size?: keyof typeof SIZES; className?: string }) {
  const url = buildProfilePhotoUrl(path);
  const shape = cn("shrink-0 border border-border-default bg-surface", SIZES[size], className);
  if (!url) {
    return (
      <span aria-hidden className={cn("flex items-center justify-center text-ink-500", shape)}>
        <Building2 className={size === "sm" ? "h-5 w-5" : "h-6 w-6"} />
      </span>
    );
  }
  // An external Supabase Storage URL; next/image has no remote pattern for it.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className={cn("object-contain", shape)} />;
}
