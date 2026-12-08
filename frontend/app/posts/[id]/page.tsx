import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, CornerDownRight } from 'lucide-react';
import PostCard from '@/components/PostCard';
import PostContent from '@/components/PostContent';
import ThreadReplies from '@/components/ThreadReplies';
import { fetchPost, type PostThread } from '@/lib/api';
import { asCount, truncate } from '@/lib/format';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const thread = await fetchPost(id, { limit: 1 });
    if (!thread) return { title: 'Transmission not found' };
    return {
      title: `${truncate(thread.post.content, 60)} — @${thread.post.username}`,
      description: truncate(thread.post.content, 160),
    };
  } catch {
    return { title: `Transmission #${id}` };
  }
}

export default async function PostThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let thread: PostThread | null = null;
  let failed = false;

  try {
    thread = await fetchPost(id, { limit: 10 });
  } catch (error) {
    console.error('[finalcut.ai] Thread fetch failed:', error);
    failed = true;
  }

  if (failed) {
    return (
      <div className="m-4 border border-destructive/40 bg-destructive/10 p-10 text-center">
        <AlertTriangle className="mx-auto mb-3 size-6 text-destructive" aria-hidden="true" />
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-destructive">Thread unavailable</h2>
        <p className="mx-auto mt-2 max-w-md text-xs text-muted-foreground">
          The relay did not answer. This is a connection problem, not a missing transmission.
        </p>
        <Link href="/" className="mt-4 inline-block border border-border px-4 py-2 text-xs uppercase tracking-[0.16em] hover:bg-muted">
          Return to mainline
        </Link>
      </div>
    );
  }

  if (!thread) notFound();

  return (
    <div className="flex flex-col pb-8">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border/70 bg-background/95 px-4 py-3 backdrop-blur-sm">
        <Link
          href="/"
          aria-label="Back to mainline"
          className="inline-flex size-8 items-center justify-center border border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-sm font-semibold uppercase tracking-[0.2em] text-foreground">Thread #{thread.post.id}</h1>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {asCount(thread.post.reply_count)} replies · opened by @{thread.post.username}
          </p>
        </div>
      </div>

      {thread.ancestors.length > 0 ? (
        <ol aria-label="Ancestor posts" className="border-b border-border/70 bg-muted/20">
          {thread.ancestors.map((ancestor) => (
            <li key={ancestor.id} className="flex gap-2 border-b border-border/40 px-4 py-2 last:border-b-0">
              <CornerDownRight className="mt-1 size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Link href={`/${ancestor.username}`} className="hover:text-foreground hover:underline">
                    @{ancestor.username}
                  </Link>
                  {' · '}
                  <Link href={`/posts/${ancestor.id}`} className="hover:text-foreground hover:underline">
                    #{ancestor.id}
                  </Link>
                </p>
                <PostContent content={truncate(ancestor.content, 220)} className="text-xs text-foreground/80" />
              </div>
            </li>
          ))}
        </ol>
      ) : null}

      <PostCard post={thread.post} variant="detail" className="bg-card/40" />

      <ThreadReplies
        postId={thread.post.id}
        initialReplies={thread.replies}
        initialHasMore={Boolean(thread.pagination?.hasMore)}
        initialNextOffset={thread.pagination?.nextOffset ?? thread.replies.length}
        replyCount={asCount(thread.post.reply_count)}
      />
    </div>
  );
}
