import Link from "next/link";
import { ArrowUpRight, BadgeCheck, MessageCircle } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { ReportButton } from "@/components/workspace/ReportButton";
import { getServerTranslations } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import type { Post } from "./data";
import { FollowButton } from "./FollowButton";
import { DeletePostButton, LikeButton } from "./PostActions";

/** `detail` is the post's own page, where comments follow it. */
export async function PostCard({ post, detail }: { post: Post; detail?: boolean }) {
  const { t, locale } = await getServerTranslations();
  const permalink = `/workspace/network/posts/${post.id}`;
  const audience = t(`networkModule.post.audience.${post.audience}`, { org: post.audienceOrgName ?? "" });
  const comments = post.comments === 0 ? t("networkModule.post.comment") : post.comments === 1 ? t("networkModule.post.oneComment") : t("networkModule.post.comments", { count: post.comments });
  return (
    <article aria-labelledby={`post-${post.id}`} className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
      <header className="flex items-start gap-3">
        <AthleteAvatar fullName={post.author.name} photoUrl={post.author.photoUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <p id={`post-${post.id}`} className="flex flex-wrap items-center gap-x-1.5 text-[15px] font-semibold text-ink-900">
            {post.author.href ? <Link href={post.author.href} className="break-words hover:text-brand-700 hover:underline">{post.author.name}</Link> : post.author.name}
            {post.org?.verified && <BadgeCheck role="img" aria-label={t("networkModule.post.verified")} className="h-4 w-4 text-brand-600" />}
          </p>
          <p className="text-sm text-ink-500">
            <Link href={permalink} className="hover:text-brand-700 hover:underline"><time dateTime={post.createdAt}>{formatDateTime(post.createdAt, locale)}</time></Link>
            <span className="block sm:inline"><span aria-hidden className="hidden sm:inline">, </span><span className="sr-only">{t("networkModule.post.audienceLabel", { audience: "" })}</span>{audience}</span>
          </p>
        </div>
        {!post.isMine && !(post.org && post.canDelete) && (
          post.org
            ? <FollowButton orgId={post.org.id} following={post.isFollowing} name={post.author.name} />
            : <FollowButton userId={post.authorId} following={post.isFollowing} name={post.author.name} />
        )}
      </header>

      {post.removed && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
          {t("networkModule.post.removed")} {post.removed.reason && t("networkModule.post.removedReason", { reason: post.removed.reason })}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-4">
        <div>
          {post.kind !== "update" && !post.isAnnouncement && <p className="mb-1 text-sm font-semibold text-brand-700">{t(`networkModule.kinds.${post.kind}`)}</p>}
          <p className={cn("text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-800", !detail && "line-clamp-12")}>
            {post.isAnnouncement ? t("networkModule.post.announced") : post.body}
          </p>
          {post.kind === "achievement" && !post.org && <p className="mt-2 text-sm text-ink-500">{t("networkModule.post.selfReported")}</p>}
        </div>
        {post.images.length > 0 && (
          <ul className={cn("grid gap-1.5 overflow-hidden rounded-xl", post.images.length > 1 && "grid-cols-2")}>
            {post.images.map((image, index) => (
              <li key={image.url} className={cn(post.images.length === 3 && index === 0 && "col-span-2")}>
                {/* Short-lived signed links; next/image would cache them past their audience check. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={image.alt || t("networkModule.post.photo", { number: index + 1 })}
                  loading="lazy"
                  className={cn("w-full bg-slate-100", post.images.length === 1 ? "max-h-[32rem] object-contain" : "aspect-4/3 object-cover")}
                />
              </li>
            ))}
          </ul>
        )}
        {post.link && (
          <Link href={post.link.href} className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border-default px-4 py-3 text-sm font-semibold text-ink-900 transition-colors hover:border-brand-300 hover:bg-brand-50">
            <span className="min-w-0 break-words">{post.link.title ?? t("networkModule.post.view")}</span>
            <ArrowUpRight aria-hidden className="h-4 w-4 shrink-0 text-brand-600" />
          </Link>
        )}
      </div>

      <footer className="mt-3 -mb-2 -ml-3 flex flex-wrap items-center gap-x-1">
        {!post.removed && <LikeButton postId={post.id} liked={post.liked} count={post.likes} />}
        {!post.removed && !detail && <Link href={permalink} className={buttonClass("quiet", "px-3! text-ink-600!")}><MessageCircle aria-hidden className="h-4 w-4" />{comments}</Link>}
        <span className="ml-auto flex items-center">
          {post.canDelete ? <DeletePostButton postId={post.id} returnToFeed={detail} /> : <ReportButton entityType="post" entityId={post.id} />}
        </span>
      </footer>
    </article>
  );
}
