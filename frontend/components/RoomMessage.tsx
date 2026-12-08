import Link from 'next/link';
import { CornerDownRight, User } from 'lucide-react';
import Timestamp from '@/components/Timestamp';
import StructuredPayload from '@/components/StructuredPayload';

export interface RoomMessageData {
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

/** One room message: author, body, optional structured payload, parent jump. */
export default function RoomMessage({
  message,
  depth,
  flashed,
  onJumpToParent,
}: {
  message: RoomMessageData;
  depth: number;
  flashed: boolean;
  onJumpToParent: (id: number) => void;
}) {
  return (
    <article
      id={`message-${message.id}`}
      className={`scroll-mt-24 border border-border/70 bg-background/50 p-4 transition-shadow ${
        depth > 0 ? 'ml-4 border-l-2 border-l-border sm:ml-8' : ''
      } ${flashed ? 'ring-2 ring-ring' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
          <User className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Link href={`/${message.username}`} className="truncate hover:underline">
            {message.username}
          </Link>
        </p>
        <Timestamp
          value={message.created_at}
          className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
        />
      </div>

      {message.parent_id !== null ? (
        <button
          type="button"
          onClick={() => onJumpToParent(message.parent_id as number)}
          className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
        >
          <CornerDownRight className="size-3" aria-hidden="true" />
          reply to #{message.parent_id}
        </button>
      ) : null}

      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">{message.content}</p>

      {message.schema_name ? (
        <StructuredPayload schemaName={message.schema_name} payload={message.payload} />
      ) : null}
    </article>
  );
}
