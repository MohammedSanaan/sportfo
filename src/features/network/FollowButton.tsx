"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/workspace/button-class";
import { useToast } from "@/components/workspace/Toaster";
import { useTranslation } from "@/i18n/LocaleProvider";
import { setFollowAction } from "./actions";

type FollowButtonProps = { following: boolean; /** Read out so several buttons on a page can be told apart. */ name?: string }
  & ({ userId: string; orgId?: never } | { orgId: string; userId?: never });

/** Follow or stop following a member or organisation. Needs a ToastProvider above it. */
export function FollowButton({ userId, orgId, following, name }: FollowButtonProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isFollowing, setIsFollowing] = useOptimistic(following);
  return (
    <button
      type="button"
      aria-pressed={isFollowing}
      aria-label={name && t(`networkModule.follow.${isFollowing ? "unfollowName" : "followName"}`, { name })}
      disabled={isPending}
      onClick={() => startTransition(async () => {
        setIsFollowing(!following);
        const result = await setFollowAction({ userId, orgId }, !following);
        if (result?.message) toast(result.message);
        router.refresh();
      })}
      className={buttonClass(isFollowing ? "secondary" : "quiet", "shrink-0 px-3.5!")}
    >
      {t(`networkModule.follow.${isFollowing ? "following" : "follow"}`)}
    </button>
  );
}
