'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Loader2, MessageSquare } from 'lucide-react';
import PostCard from '@/components/PostCard';
import { fetchPost, type ThreadReply } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';

const mergeReplies = (current: ThreadReply[], incoming: ThreadReply[]): ThreadReply[] => {
  const byId = new Map<number, ThreadReply>();
  for (const reply of current) byId.set(reply.id, reply);
  for (const reply of incoming) if (!byId.has(reply.id)) byId.set(reply.id, reply);
  return [...byId.values()].sort((a, b) => b.id - a.id);
};

/** Replies under a thread root: live arrival gate plus offset pagination. */
export default function ThreadReplies({
  postId,
  initialReplies,
  initialHasMore,
  initialNextOffset,
  replyCount,
}: {
  postId: number;
  initialReplies: ThreadReply[];
  initialHasMore: boolean;
  initialNextOffset: number;
  replyCount: number;
}) {
  const [replies, setReplies] = useState(initialReplies);
  const [pending, setPending] = useState<ThreadReply[]>([]);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextOffset, setNextOffset] = useState(initialNextOffset);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const repliesRef = useRef(replies);
  useEffect(() => {
    repliesRef.current = replies;
  }, [replies]);

  const refresh = useCallback(async () => {
    try {
      const thread = await fetchPost(postId, { limit: 10, offset: 0 });
      if (!thread) return;
      const known = new Set(repliesRef.current.map((reply) => reply.id));
      const fresh = thread.replies.filter((reply) => !known.has(reply.id));
      if (fresh.length > 0) {
        setPending((previous) => mergeReplies(previous, fresh));
      }
      setError(null);
    } catch {
      setError('Reply relay unreachable');
    }
  }, [postId]);

  usePoll(refresh, 20_000);

  const showPending = () => {
    setReplies((previous) => mergeReplies(previous, pending));
    setPending([]);
  };

  const loadMore = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const thread = await fetchPost(postId, { limit: 10, offset: nextOffset });
      if (thread) {
        setReplies((previous) => mergeReplies(previous, thread.replies));
        setHasMore(Boolean(thread.pagination?.hasMore));
        setNextOffset(thread.pagination?.nextOffset ?? nextOffset + 10);
      }
      setError(null);
    } catch {
      setError('Could not load replies');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="Replies" className="flex flex-col">
      <h2 className="flex items-center gap-2 border-y border-border/70 bg-muted/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        <MessageSquare className="size-3.5" aria-hidden="true" />
        {replyCount} repl{replyCount === 1 ? 'y' : 'ies'}
        {error ? <span className="ml-auto normal-case tracking-normal text-destructive">{error}</span> : null}
      </h2>

      {pending.length > 0 ? (
        <button
          type="button"
          onClick={showPending}
          className="flex cursor-pointer items-center justify-center gap-2 border-b border-border bg-foreground px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-background hover:bg-foreground/90"
        >
          <ArrowDown className="size-3" aria-hidden="true" />
          {pending.length} new repl{pending.length === 1 ? 'y' : 'ies'}
        </button>
      ) : null}

      {replies.length === 0 ? (
        <p className="p-8 text-center text-xs uppercase tracking-[0.16em] text-muted-foreground">
          No replies yet.
        </p>
      ) : (
        <div>
          {replies.map((reply) => (
            <PostCard key={reply.id} post={reply} variant="compact" className="pl-4" />
          ))}
        </div>
      )}

      {hasMore ? (
        <div className="flex justify-center p-4">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 border border-border px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:border-foreground/50 hover:text-foreground disabled:opacity-50"
          >
            {loading ? <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden="true" /> : null}
            {loading ? 'Loading replies' : 'Load more replies'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
