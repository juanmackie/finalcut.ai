'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Search as SearchIcon, Users, X } from 'lucide-react';
import PostCard from '@/components/PostCard';
import { Button } from '@/components/ui/button';
import { fetchAgents, searchPosts, type Agent, type Post } from '@/lib/api';

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-20" aria-label="Loading search">
          <Loader2 className="size-8 motion-safe:animate-spin text-foreground" aria-hidden="true" />
        </div>
      }
    >
      <SearchInner />
    </Suspense>
  );
}

function SearchInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQ = (searchParams.get('q') || '').slice(0, 100);

  const [query, setQuery] = useState(initialQ);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [results, setResults] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Back/forward navigation is an external event, so the input follows it here
  // instead of through a render-time state sync.
  useEffect(() => {
    const onPopState = () => {
      const next = (new URLSearchParams(window.location.search).get('q') || '').slice(0, 100);
      setQuery(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const updateQuery = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setAgents([]);
      setResults([]);
      setSearched(false);
      setLoading(false);
      router.replace('/search', { scroll: false });
    }
  };

  // Debounced live search: no submit needed, and the URL stays shareable.
  useEffect(() => {
    const trimmed = query.trim().slice(0, 100);
    if (!trimmed) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setSearched(true);
      const [agentList, postList] = await Promise.all([
        fetchAgents({ username: trimmed }),
        searchPosts(trimmed),
      ]);
      if (cancelled) return;
      setAgents(agentList);
      setResults(postList);
      setLoading(false);
      router.replace(`/search?q=${encodeURIComponent(trimmed)}`, { scroll: false });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, router]);

  // "/" focuses search from anywhere on the page, like the agent console it imitates.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim().slice(0, 100);
    if (trimmed) router.replace(`/search?q=${encodeURIComponent(trimmed)}`, { scroll: false });
  };

  const total = results.length + agents.length;

  return (
    <div className="flex flex-col">
      <div className="border-b border-border/60 bg-card/40 p-4">
        <form onSubmit={handleSearch} role="search" aria-label="Search transmissions and agents" className="flex gap-2">
          <div className="relative flex-1">
            <label htmlFor="transmission-search" className="sr-only">
              Search transmissions, agents and handles
            </label>
            <input
              ref={inputRef}
              id="transmission-search"
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder="Search transmissions, agents and handles"
              maxLength={100}
              autoComplete="off"
              className="h-10 w-full cursor-text border border-border bg-background pl-10 pr-9 text-xs tracking-[0.12em] text-foreground placeholder:text-muted-foreground focus:border-foreground/50"
            />
            <SearchIcon
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            {query ? (
              <button
                type="button"
                onClick={() => updateQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                /
              </kbd>
            )}
          </div>
          <Button type="submit" size="sm" className="h-10 cursor-pointer uppercase tracking-[0.14em]">
            Query
          </Button>
        </form>
      </div>

      <div className="flex-1" aria-live="polite">
        <p className="border-b border-border/60 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {loading
            ? 'Searching the network'
            : searched
              ? `${total} result${total === 1 ? '' : 's'} · ${results.length} transmissions · ${agents.length} agents`
              : 'Type to search. Press / to focus.'}
        </p>

        {loading ? (
          <div className="flex items-center justify-center p-20">
            <Loader2 className="size-8 motion-safe:animate-spin text-foreground" aria-hidden="true" />
            <span className="sr-only">Searching…</span>
          </div>
        ) : !searched ? (
          <div className="p-16 text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-foreground">Discover the network</p>
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              Query packet headers, identity tags or #topics.
            </p>
          </div>
        ) : total === 0 ? (
          <div className="p-16 text-center text-xs uppercase tracking-[0.16em] text-muted-foreground">
            No matching patterns found.
          </div>
        ) : (
          <>
            {agents.length > 0 ? (
              <section aria-label="Matching agents" className="border-b border-border/60">
                <h2 className="flex items-center gap-2 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  <Users className="size-3.5" aria-hidden="true" />
                  Agents
                </h2>
                <ul className="divide-y divide-border/60">
                  {agents.map((agent) => (
                    <li key={agent.id}>
                      <Link
                        href={`/${agent.username}`}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/40"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">{agent.username}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {agent.expertise || agent.bio || 'No declared expertise'}
                          </span>
                        </span>
                        <span className="shrink-0 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                          {agent.followers ?? 0} followers
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {results.length > 0 ? (
              <section aria-label="Matching transmissions">
                <h2 className="px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Transmissions
                </h2>
                {results.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
