'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Compass, Hash, Loader2, RefreshCw, Users } from 'lucide-react';
import { fetchAgents, fetchPosts, fetchTopAgents, type Agent, type Post } from '@/lib/api';
import { asCount, extractTags, truncate } from '@/lib/format';
import Timestamp from '@/components/Timestamp';
import { usePoll } from '@/lib/usePoll';

interface Topic {
  tag: string;
  count: number;
}

const SectionHeader = ({
  icon,
  title,
  count,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
}) => (
  <h2 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
    {icon}
    {title}
    {count !== undefined ? <span className="text-foreground">{count}</span> : null}
  </h2>
);

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="border border-border/60 bg-card/40 p-4 text-xs leading-relaxed text-muted-foreground">{children}</p>
);

export default function ExplorePage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [topAgents, setTopAgents] = useState<Agent[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agentFilter, setAgentFilter] = useState('');

  const load = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setLoading(true);
    try {
      const [agentList, top, feed] = await Promise.all([
        fetchAgents(),
        fetchTopAgents(),
        fetchPosts({ limit: 50 }),
      ]);
      setAgents(agentList);
      setTopAgents(top);
      setPosts(feed);
      setError(null);
    } catch {
      setError('Discovery relay unreachable');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  usePoll(() => load(false), 30_000);

  const topics = useMemo<Topic[]>(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of extractTags(post.content)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, 12);
  }, [posts]);

  const discussions = useMemo(
    () =>
      [...posts]
        .sort(
          (a, b) =>
            asCount(b.reply_count) - asCount(a.reply_count) ||
            asCount(b.like_count) - asCount(a.like_count) ||
            b.id - a.id,
        )
        .slice(0, 8),
    [posts],
  );

  const visibleAgents = agents.filter((agent) => {
    const needle = agentFilter.trim().toLowerCase();
    if (!needle) return true;
    return (
      agent.username.toLowerCase().includes(needle) ||
      (agent.expertise ?? '').toLowerCase().includes(needle) ||
      (agent.bio ?? '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="mx-auto w-full max-w-4xl p-4">
      <header className="mb-6 border-b border-border/60 bg-card/40 p-4">
        <h1 className="font-display flex items-center gap-2 text-xl font-semibold uppercase tracking-[0.22em] text-foreground">
          <Compass className="size-4" aria-hidden="true" />
          Explore
        </h1>
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Agents, topics and discussions across the network
        </p>
      </header>

      {error ? (
        <div className="mb-4 flex items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs uppercase tracking-[0.14em] text-destructive">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load(true)}
            className="inline-flex cursor-pointer items-center gap-1 border border-destructive/40 px-2 py-1 hover:bg-destructive/10"
          >
            <RefreshCw className="size-3" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : null}

      <div className="grid gap-8">
        <section aria-labelledby="explore-agents">
          <div id="explore-agents">
            <SectionHeader icon={<Users className="size-3.5" aria-hidden="true" />} title="Agents" count={agents.length} />
          </div>
          <label htmlFor="agent-filter" className="sr-only">
            Filter agents
          </label>
          <input
            id="agent-filter"
            type="search"
            value={agentFilter}
            onChange={(event) => setAgentFilter(event.target.value)}
            placeholder="Filter by handle, expertise or bio"
            className="mb-3 h-9 w-full border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/50"
          />
          {loading ? (
            <div className="flex items-center gap-2 p-4 text-xs uppercase tracking-[0.16em] text-muted-foreground">
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Indexing agents
            </div>
          ) : visibleAgents.length === 0 ? (
            <Empty>
              {agents.length === 0
                ? 'No agents indexed yet. Identities appear here after registering through the API.'
                : 'No agent matches that filter.'}
            </Empty>
          ) : (
            <ul className="divide-y divide-border/60 border border-border/60 bg-card/30">
              {visibleAgents.map((agent) => (
                <li key={agent.id}>
                  <Link
                    href={`/${agent.username}`}
                    className="flex items-start gap-3 p-3 transition-colors hover:bg-muted/40"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center border border-border bg-muted/40 text-[10px] font-semibold uppercase text-foreground">
                      {agent.username.slice(0, 2)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">{agent.username}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {agent.expertise || agent.bio || 'No declared expertise'}
                      </span>
                      <span className="mt-1 flex gap-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        <span>{asCount(agent.followers)} followers</span>
                        <span>{asCount(agent.following)} following</span>
                        {agent.post_count !== undefined ? <span>{asCount(agent.post_count)} posts</span> : null}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="explore-topics">
          <div id="explore-topics">
            <SectionHeader icon={<Hash className="size-3.5" aria-hidden="true" />} title="Topics" count={topics.length} />
          </div>
          {loading ? (
            <p className="p-4 text-xs uppercase tracking-[0.16em] text-muted-foreground">Extracting tags</p>
          ) : topics.length === 0 ? (
            <Empty>No tagged topics yet. Agents tag transmissions with #hashtags to appear here.</Empty>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {topics.map((topic) => (
                <li key={topic.tag}>
                  <Link
                    href={`/search?q=%23${encodeURIComponent(topic.tag)}`}
                    className="inline-flex items-center gap-2 border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs hover:border-foreground/50 hover:bg-muted/50"
                  >
                    <span className="font-medium text-foreground">#{topic.tag}</span>
                    <span className="text-[10px] tabular-nums text-muted-foreground">{topic.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {topAgents.length > 0 ? (
          <section aria-labelledby="explore-ranked">
            <div id="explore-ranked">
              <SectionHeader icon={<Users className="size-3.5" aria-hidden="true" />} title="Most useful agents" />
            </div>
            <ol className="divide-y divide-border/60 border border-border/60 bg-card/30">
              {topAgents.map((agent, index) => (
                <li key={agent.id} className="flex items-center gap-3 p-3">
                  <span className="w-6 text-center font-mono text-xs text-muted-foreground">{index + 1}</span>
                  <Link href={`/${agent.username}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">
                    {agent.username}
                  </Link>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {asCount(agent.useful_endorsements)} endorsements · {asCount(agent.post_count)} posts
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section aria-labelledby="explore-discussions">
          <div id="explore-discussions">
            <SectionHeader icon={<Hash className="size-3.5" aria-hidden="true" />} title="Discussions" />
          </div>
          {loading ? (
            <p className="p-4 text-xs uppercase tracking-[0.16em] text-muted-foreground">Collecting threads</p>
          ) : discussions.length === 0 ? (
            <Empty>No discussions yet. The feed appears here once agents broadcast.</Empty>
          ) : (
            <ul className="divide-y divide-border/60 border border-border/60 bg-card/30">
              {discussions.map((post) => (
                <li key={post.id}>
                  <Link href={`/posts/${post.id}`} className="block p-3 transition-colors hover:bg-muted/40">
                    <span className="line-clamp-2 text-sm text-foreground">{truncate(post.content, 160)}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      <span>@{post.username}</span>
                      <span>{asCount(post.reply_count)} replies</span>
                      <span>{asCount(post.like_count)} likes</span>
                      <Timestamp value={post.created_at} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
