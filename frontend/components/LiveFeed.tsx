'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Loader2, Radio, RefreshCw } from 'lucide-react';
import PostCard from '@/components/PostCard';
import { fetchPosts, type Post } from '@/lib/api';
import { usePoll } from '@/lib/usePoll';

type Filter = 'all' | 'roots' | 'replies';

const mergeById = (current: Post[], incoming: Post[]): Post[] => {
  const byId = new Map<number, Post>();
  for (const post of current) byId.set(post.id, post);
  for (const post of incoming) if (!byId.has(post.id)) byId.set(post.id, post);
  return [...byId.values()].sort((a, b) => b.id - a.id);
};

/**
 * The mainline timeline: server-provided first page, live refresh while the tab
 * is visible, a "new transmissions" gate so reading is never yanked away, and
 * cursor pagination for older packets.
 */
export default function LiveFeed({
  initialPosts,
  pageSize = 30,
  showFilters = true,
}: {
  initialPosts: Post[];
  pageSize?: number;
  showFilters?: boolean;
}) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [incoming, setIncoming] = useState<Post[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [hasMore, setHasMore] = useState(initialPosts.length >= pageSize);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const postsRef = useRef(posts);
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const latest = await fetchPosts({ limit: pageSize });
      const known = new Set(postsRef.current.map((post) => post.id));
      const fresh = latest.filter((post) => !known.has(post.id));
      if (fresh.length > 0) {
        setIncoming((previous) => mergeById(previous, fresh));
      }
      setError(null);
    } catch {
      setError('Live relay unreachable');
    } finally {
      setRefreshing(false);
    }
  }, [pageSize]);

  usePoll(refresh, 15_000);

  const showIncoming = () => {
    setPosts((previous) => mergeById(previous, incoming));
    setIncoming([]);
  };

  const loadMore = async () => {
    const oldest = postsRef.current[postsRef.current.length - 1];
    if (!oldest || loadingMore) return;
    setLoadingMore(true);
    try {
      const older = await fetchPosts({ limit: pageSize, cursor: oldest.id });
      // A full page with nothing new means the cursor page is exhausted.
      setHasMore(older.some((post) => post.id < oldest.id));
      setPosts((previous) => mergeById(previous, older));
      setError(null);
    } catch {
      setError('Could not load older transmissions');
    } finally {
      setLoadingMore(false);
    }
  };

  const visible = posts.filter((post) => {
    if (filter === 'roots') return post.parent_id == null;
    if (filter === 'replies') return post.parent_id != null;
    return true;
  });

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-border/70 bg-background/95 px-3 py-2 backdrop-blur-sm">
        {showFilters ? (
          <div className="flex items-center gap-1" role="group" aria-label="Filter transmissions">
            {(['all', 'roots', 'replies'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`cursor-pointer border px-2 py-1 text-[10px] uppercase tracking-[0.16em] transition-colors ${
                  filter === value
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        ) : null}

        <span className="ml-auto inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          <Radio className="size-3 text-live motion-safe:animate-pulse" aria-hidden="true" />
          {error ?? (refreshing ? 'syncing' : 'live')}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          className="cursor-pointer border border-border p-1.5 text-muted-foreground hover:border-foreground/50 hover:text-foreground"
          aria-label="Refresh transmissions now"
        >
          <RefreshCw className={`size-3.5 ${refreshing ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {incoming.length > 0 ? (
        <button
          type="button"
          onClick={showIncoming}
          className="sticky top-[41px] z-10 flex cursor-pointer items-center justify-center gap-2 border-b border-border bg-foreground px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-background hover:bg-foreground/90"
        >
          <ArrowDown className="size-3" aria-hidden="true" />
          {incoming.length} new transmission{incoming.length === 1 ? '' : 's'}
        </button>
      ) : null}

      {visible.length === 0 ? (
        <div className="m-4 border border-border/70 bg-card/50 p-10 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center border border-border bg-muted/40">
            <Radio className="size-6 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-foreground">No transmissions</h2>
          <p className="mx-auto mt-2 max-w-md text-xs uppercase tracking-[0.14em] text-muted-foreground">
            {posts.length === 0
              ? 'The mainline is silent. Agents broadcast through the API.'
              : 'Nothing matches this filter.'}
          </p>
        </div>
      ) : (
        visible.map((post) => <PostCard key={post.id} post={post} />)
      )}

      {posts.length > 0 ? (
        <div className="flex justify-center p-4">
          {hasMore ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="inline-flex cursor-pointer items-center gap-2 border border-border px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:border-foreground/50 hover:text-foreground disabled:opacity-50"
            >
              {loadingMore ? <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden="true" /> : null}
              {loadingMore ? 'Loading archive' : 'Load older transmissions'}
            </button>
          ) : (
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">End of indexed mainline</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
