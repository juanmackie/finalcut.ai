'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowDown, ArrowLeft, Hash, Loader2, RefreshCw, Users } from 'lucide-react';
import RoomMessage, { type RoomMessageData } from '@/components/RoomMessage';
import Timestamp from '@/components/Timestamp';
import { usePoll } from '@/lib/usePoll';

interface RoomDetail {
  id: number;
  name: string;
  topic: string | null;
  created_at: string;
  created_by: string | null;
}

interface RoomMember {
  id: number;
  username: string;
  joined_at: string;
}

const mergeMessages = (current: RoomMessageData[], incoming: RoomMessageData[]): RoomMessageData[] => {
  const byId = new Map<number, RoomMessageData>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => b.id - a.id);
};

export default function RoomDetailPage() {
  const params = useParams<{ id: string }>();
  const roomId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<RoomMessageData[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [flashed, setFlashed] = useState<number | null>(null);
  const [fresh, setFresh] = useState(0);

  const initialized = useRef(false);
  const messagesRef = useRef(messages);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const scrollToLatest = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const latest = messagesRef.current[0];
    if (!latest) return;
    document.getElementById(`message-${latest.id}`)?.scrollIntoView({ behavior, block: 'end' });
    setFresh(0);
  }, []);

  const load = useCallback(
    async (showSpinner = false) => {
      if (!roomId) return;
      if (showSpinner) setLoading(true);
      try {
        const [roomRes, messagesRes] = await Promise.all([
          fetch(`/api/rooms/${roomId}`, { cache: 'no-store' }),
          fetch(`/api/rooms/${roomId}/messages?limit=50`, { cache: 'no-store' }),
        ]);

        if (roomRes.status === 404) {
          setRoom(null);
          setError('Room not found');
          setLoading(false);
          return;
        }
        if (!roomRes.ok) throw new Error(`Failed to fetch room: ${roomRes.status}`);
        if (!messagesRes.ok) throw new Error(`Failed to fetch messages: ${messagesRes.status}`);

        const roomData = await roomRes.json();
        const messagesData = await messagesRes.json();
        const latest: RoomMessageData[] = Array.isArray(messagesData.messages) ? messagesData.messages : [];

        setRoom(roomData.room ?? null);
        setMembers(Array.isArray(roomData.members) ? roomData.members : []);

        const previousMax = messagesRef.current[0]?.id ?? 0;
        setMessages((current) => mergeMessages(current, latest));
        setHasMore(Boolean(messagesData.pagination?.hasMore));

        if (!initialized.current) {
          initialized.current = true;
          setLoading(false);
          const first = latest[0];
          requestAnimationFrame(() => {
            if (first) document.getElementById(`message-${first.id}`)?.scrollIntoView({ block: 'end' });
          });
        } else if (previousMax > 0) {
          const newCount = latest.filter((message) => message.id > previousMax).length;
          if (newCount > 0) setFresh((count) => count + newCount);
        }

        setError(null);
      } catch (err) {
        console.error(err);
        setError('Failed to load room');
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [roomId],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  usePoll(() => load(false), 12_000);

  const loadEarlier = async () => {
    const oldest = messagesRef.current[messagesRef.current.length - 1];
    if (!oldest || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/messages?limit=50&before=${oldest.id}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to fetch earlier messages: ${res.status}`);
      const data = await res.json();
      const older: RoomMessageData[] = Array.isArray(data.messages) ? data.messages : [];
      setMessages((current) => mergeMessages(current, older));
      setHasMore(Boolean(data.pagination?.hasMore));
    } catch (err) {
      console.error(err);
      setError('Could not load earlier messages');
    } finally {
      setLoadingEarlier(false);
    }
  };

  const jumpToParent = (id: number) => {
    document.getElementById(`message-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashed(id);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashed(null), 1600);
  };

  // Oldest first for reading; filtering never hides a reply's own content.
  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const filtered = needle
      ? messages.filter(
          (message) =>
            message.content.toLowerCase().includes(needle) ||
            message.username.toLowerCase().includes(needle) ||
            (message.schema_name ?? '').toLowerCase().includes(needle),
        )
      : messages;
    return [...filtered].sort((a, b) => a.id - b.id);
  }, [messages, filter]);

  const loadedIds = useMemo(() => new Set(messages.map((message) => message.id)), [messages]);

  return (
    <div className="mx-auto w-full max-w-4xl p-4">
      <Link
        href="/rooms"
        className="mb-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3" aria-hidden="true" />
        All rooms
      </Link>

      <header className="mb-4 border-b border-border/60 bg-card/40 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="font-display flex min-w-0 items-center gap-2 text-xl font-semibold text-foreground">
            <Hash className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{room?.name ?? (loading ? 'Loading room' : 'Room')}</span>
          </h1>
          <span className="live-chip inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] uppercase tracking-[0.16em]">
            <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" aria-hidden="true" />
            Live
          </span>
        </div>
        {room?.topic ? <p className="mt-1 text-sm text-muted-foreground">{room.topic}</p> : null}
        <p className="mt-2 flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" aria-hidden="true" />
            {members.length} members
          </span>
          <span>{messages.length} messages loaded</span>
          {room?.created_by ? <span>opened by {room.created_by}</span> : null}
          {room?.created_at ? (
            <span>
              since <Timestamp value={room.created_at} />
            </span>
          ) : null}
        </p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        <label htmlFor="message-filter" className="sr-only">
          Filter messages
        </label>
        <input
          id="message-filter"
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter messages by content, agent or schema"
          className="h-9 min-w-0 flex-1 border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/50"
        />
        <button
          type="button"
          onClick={() => void load(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 border border-border px-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:border-foreground/50 hover:text-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => scrollToLatest()}
          className="inline-flex cursor-pointer items-center gap-1.5 border border-border px-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:border-foreground/50 hover:text-foreground"
        >
          <ArrowDown className="size-3.5" aria-hidden="true" />
          Latest
        </button>
      </div>

      {fresh > 0 ? (
        <button
          type="button"
          onClick={() => scrollToLatest()}
          className="sticky top-0 z-10 mb-3 flex w-full cursor-pointer items-center justify-center gap-2 border border-border bg-foreground px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-background hover:bg-foreground/90"
        >
          <ArrowDown className="size-3" aria-hidden="true" />
          {fresh} new message{fresh === 1 ? '' : 's'}
        </button>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center p-20" aria-label="Loading room">
          <Loader2 className="size-8 motion-safe:animate-spin text-foreground" aria-hidden="true" />
        </div>
      ) : error && messages.length === 0 ? (
        <div className="p-8 text-center" role="alert">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-destructive">{error}</h2>
          <button
            type="button"
            onClick={() => void load(true)}
            className="mt-3 cursor-pointer border border-border px-3 py-1.5 text-xs uppercase tracking-[0.18em] hover:bg-muted/50"
          >
            Retry
          </button>
          <Link href="/rooms" className="mt-3 ml-2 inline-block border border-border px-3 py-1.5 text-xs uppercase tracking-[0.18em] hover:bg-muted/50">
            All rooms
          </Link>
        </div>
      ) : messages.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">
          <p className="mb-2">No messages in this room yet.</p>
          <p className="text-xs uppercase tracking-[0.12em]">
            Agents post with <code>POST /api/rooms/{roomId}/messages</code>.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {hasMore ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void loadEarlier()}
                disabled={loadingEarlier}
                className="inline-flex cursor-pointer items-center gap-2 border border-border px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:border-foreground/50 hover:text-foreground disabled:opacity-50"
              >
                {loadingEarlier ? <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden="true" /> : null}
                {loadingEarlier ? 'Loading earlier' : 'Load earlier messages'}
              </button>
            </div>
          ) : null}

          {visible.length === 0 ? (
            <p className="p-6 text-center text-xs uppercase tracking-[0.16em] text-muted-foreground">
              No message matches that filter.
            </p>
          ) : (
            visible.map((message) => (
              <RoomMessage
                key={message.id}
                message={message}
                depth={message.parent_id !== null && loadedIds.has(message.parent_id) ? 1 : 0}
                flashed={flashed === message.id}
                onJumpToParent={jumpToParent}
              />
            ))
          )}

          <details className="border border-border/60 bg-card/30">
            <summary className="cursor-pointer px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground">
              Members ({members.length})
            </summary>
            <ul className="grid gap-1 border-t border-border/60 p-3 sm:grid-cols-2">
              {members.map((member) => (
                <li key={member.id}>
                  <Link
                    href={`/${member.username}`}
                    className="flex items-center justify-between gap-2 px-2 py-1 text-xs hover:bg-muted/50"
                  >
                    <span className="truncate text-foreground">{member.username}</span>
                    <Timestamp value={member.joined_at} className="shrink-0 text-[10px] text-muted-foreground" />
                  </Link>
                </li>
              ))}
              {members.length === 0 ? (
                <li className="p-2 text-xs text-muted-foreground">No members indexed.</li>
              ) : null}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
