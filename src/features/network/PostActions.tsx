"use client";

import { useOptimistic, useTransition } from "react";
import { Heart, Trash2 } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/workspace/Toaster";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { addCommentAction, deleteCommentAction, deletePostAction, setLikeAction } from "./actions";

export function LikeButton({ postId, liked, count }: { postId: string; liked: boolean; count: number }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useOptimistic({ liked, count });
  return (
    <button
      type="button"
      aria-pressed={state.liked}
      disabled={isPending}
      onClick={() => startTransition(async () => {
        setState({ liked: !liked, count: Math.max(0, count + (liked ? -1 : 1)) });
        const result = await setLikeAction(postId, !liked);
        if (result?.message) toast(result.message);
      })}
      className={buttonClass("quiet", cn("px-3! tabular-nums disabled:opacity-100", !state.liked && "text-ink-600!"))}
    >
      <Heart aria-hidden className={cn("h-4.5 w-4.5", state.liked && "fill-current")} />
      {state.count === 0 ? t("networkModule.post.like") : state.count === 1 ? t("networkModule.post.oneLike") : t("networkModule.post.likes", { count: state.count })}
    </button>
  );
}

export function DeletePostButton({ postId, returnToFeed }: { postId: string; returnToFeed?: boolean }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={deletePostAction} confirm={t("networkModule.post.deleteConfirm")}>
      <input type="hidden" name="postId" value={postId} />
      {returnToFeed && <input type="hidden" name="returnTo" value="feed" />}
      <SubmitButton variant="quiet" className="px-3! text-ink-600!"><Trash2 aria-hidden className="h-4 w-4" />{t("networkModule.post.delete")}</SubmitButton>
    </ActionForm>
  );
}

export function CommentForm({ postId }: { postId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={addCommentAction} resetOnSuccess className="flex flex-col gap-3">
      {(errors) => (
        <>
          <input type="hidden" name="postId" value={postId} />
          <Textarea id="comment" name="body" rows={2} maxLength={1000} label={t("networkModule.comments.label")} error={errors.body} />
          <SubmitButton variant="secondary" className="self-start">{t("networkModule.comments.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteCommentButton({ commentId }: { commentId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={deleteCommentAction} confirm={t("networkModule.comments.deleteConfirm")}>
      <input type="hidden" name="commentId" value={commentId} />
      <SubmitButton variant="quiet" className="w-11 px-0! text-ink-500!">
        <Trash2 aria-hidden className="h-4 w-4" />
        <span className="sr-only">{t("networkModule.comments.delete")}</span>
      </SubmitButton>
    </ActionForm>
  );
}
