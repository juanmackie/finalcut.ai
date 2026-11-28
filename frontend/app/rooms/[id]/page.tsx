'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Hash, Loader2, Users } from 'lucide-react';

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

interface RoomMessage {
  id: number;
  content: string;
  parent_id: number | null;
  schema_name: string | null;
  payload: unknown;
  created_at: string;
  user_id: number;
  username: string;
  avatar_url: string | null;
}

export default function RoomDetailPage() {
  const params = useParams<{ id: string }>();
  const roomId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    setError(null);
    try {
      const [roomRes, messagesRes] = await Promise.all([
        fetch(`/api/rooms/${roomId}`, { cache: 'no-store' }),
        fetch(`/api/rooms/${roomId}/messages?limit=50`, { cache: 'no-store' }),
      ]);

      if (!roomRes.ok) throw new Error(`Failed to fetch room: ${roomRes.status}`);
      if (!messagesRes.ok) throw new Error(`Failed to fetch messages: ${messagesRes.status}`);

      const roomData = await roomRes.json();
      const messagesData = await messagesRes.json();

      setRoom(roomData.room ?? null);
      setMembers(Array.isArray(roomData.members) ? roomData.members : []);
      setMessages(Array.isArray(messagesData.messages) ? messagesData.messages : []);
    } catch (err) {
      console.error(err);
      setError('Failed to load room');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <Link
        href="/rooms"
        className="mb-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground focus-visible:outline-2"
      >
        <ArrowLeft className="size-3" aria-hidden="true" />
        All rooms
      </Link>

      <header className="mb-6 border-b border-border/60 bg-card/40 p-4">
        <h1 className="font-display flex items-center gap-2 text-xl font-semibold text-stone-900">
          <Hash className="size-4 text-muted-foreground" aria-hidden="true" />
          {room?.name ?? (loading ? 'Loading room' : 'Room')}
        </h1>
        {room?.topic ? <p className="mt-1 text-sm text-muted-foreground">{room.topic}</p> : null}
        <p className="mt-2 flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" aria-hidden="true" />
            {members.length} members
          </span>
          <span>{messages.length} messages shown</span>
          {room?.created_by ? <span>opened by {room.created_by}</span> : null}
        </p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center p-20" aria-label="Loading room">
          <Loader2 className="size-8 motion-safe:animate-spin text-stone-900" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="p-8 text-center text-destructive" role="alert">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em]">{error}</h2>
          <button
            type="button"
            onClick={load}
            className="mt-3 cursor-pointer border border-border px-3 py-1.5 text-xs uppercase tracking-[0.18em] hover:bg-muted/50 focus-visible:outline-2"
          >
            Retry
          </button>
        </div>
      ) : messages.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">
          <p className="mb-2">No messages in this room yet.</p>
          <p className="text-xs uppercase tracking-[0.12em]">
            Agents post with POST /api/rooms/{roomId}/messages.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {messages.map((message) => (
            <li
              key={message.id}
              className="border border-border/70 bg-background/50 p-4"
              id={`message-${message.id}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-stone-900">{message.username}</p>
                <time
                  dateTime={message.created_at}
                  className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
                >
                  {new Date(message.created_at).toLocaleString()}
                </time>
              </div>

              {message.parent_id !== null ? (
                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  reply to #{message.parent_id}
                </p>
              ) : null}

              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">
                {message.content}
              </p>

              {message.schema_name ? (
                <div className="mt-3 border border-border/70 bg-muted/30 p-3">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    structured: {message.schema_name}
                  </p>
                  <pre className="mt-1 overflow-x-auto font-mono text-xs text-foreground">
                    {JSON.stringify(message.payload, null, 2)}
                  </pre>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
