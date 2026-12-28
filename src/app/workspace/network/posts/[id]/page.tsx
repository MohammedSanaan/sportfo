import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { isUuid } from "@/features/messages/is-uuid";
import { hydratePosts } from "@/features/network/data";
import { CommentForm, DeleteCommentButton } from "@/features/network/PostActions";
import { PostCard } from "@/features/network/PostCard";
import { getServerTranslations } from "@/i18n/server";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Post | SportFo" };

const COMMENTS_PAGE = 20;
const MAX_COMMENTS = 500;

export default async function PostPage({ params, searchParams }: PageProps<"/workspace/network/posts/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const { user, access, supabase } = await requireUser(`/workspace/network/posts/${id}`);
  if (!isUuid(id)) notFound();
  const { t, locale } = await getServerTranslations();
  const { data: rows, error } = await supabase.rpc("get_post", { p_post: id });
  if (error) throw new Error(`get_post failed: ${error.message}`);
  const [post] = await hydratePosts(supabase, user.id, rows);
  if (!post) notFound();

  const shown = Math.min(MAX_COMMENTS, Math.max(COMMENTS_PAGE, Math.floor(Number(query.comments)) || 0));
  // Newest page first from the database, then shown in reading order.
  const { data, error: commentsError } = await supabase
    .from("post_comments").select("id, author_id, body, created_at").eq("post_id", id).order("created_at", { ascending: false }).limit(shown + 1);
  if (commentsError) console.error("post_comments failed:", commentsError);
  const comments = (data ?? []).slice(0, shown).reverse();
  const cards = await getMemberCards(supabase, comments.map((comment) => comment.author_id));
  const canModerate = post.canDelete || hasPlatformRole(access, "moderator");

  return (
    <>
      <PageHeader title={t("networkModule.post.title")} back={{ href: "/workspace/network", label: t("networkModule.title") }} />
      <div className="flex max-w-2xl flex-col gap-5">
        <PostCard post={post} detail />
        {!post.removed && (
          <Panel title={t("networkModule.comments.title")}>
            {commentsError && <p role="alert" className="text-sm font-medium text-red-700">{t("networkModule.comments.failed")}</p>}
            {!commentsError && comments.length === 0 && <p className="text-sm text-ink-500">{t("networkModule.comments.empty")}</p>}
            {(data?.length ?? 0) > shown && shown < MAX_COMMENTS && (
              <Link scroll={false} href={`/workspace/network/posts/${id}?comments=${shown + COMMENTS_PAGE}`} className={buttonClass("quiet", "mb-2 -ml-3")}>{t("networkModule.comments.more")}</Link>
            )}
            <ul className="divide-y divide-border-default">
              {comments.map((comment) => {
                const card = comment.author_id ? cards.get(comment.author_id) : undefined;
                return (
                  <li key={comment.id} className="flex items-start gap-3 py-3.5 first:pt-0">
                    <AthleteAvatar fullName={card?.displayName ?? null} photoUrl={card?.photoUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-semibold text-ink-900">{card?.displayName}</span>{" "}
                        <time dateTime={comment.created_at} className="text-ink-500">{formatDateTime(comment.created_at, locale)}</time>
                      </p>
                      <p className="mt-0.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-800">{comment.body}</p>
                    </div>
                    {(canModerate || comment.author_id === user.id) && <DeleteCommentButton commentId={comment.id} />}
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 border-t border-border-default pt-5"><CommentForm postId={id} /></div>
          </Panel>
        )}
      </div>
    </>
  );
}
