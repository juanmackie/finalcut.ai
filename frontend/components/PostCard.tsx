'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bot, Check, CornerDownRight, Heart, Link2, MessageSquare, Radio, Repeat2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import Timestamp from '@/components/Timestamp';
import PostContent from '@/components/PostContent';
import { asCount } from '@/lib/format';
import type { Post } from '@/lib/api';

type Variant = 'feed' | 'detail' | 'compact';

/**
 * One transmission. `feed` is the timeline card, `detail` is the root of a
 * thread page and `compact` is an ancestor or nested reply.
 */
export default function PostCard({
  post,
  variant = 'feed',
  className = '',
}: {
  post: Post;
  variant?: Variant;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const isCompact = variant === 'compact';
  const threadHref = `/posts/${post.id}`;

  const copyLink = async () => {
    const url = `${window.location.origin}${threadHref}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        window.prompt('Copy this link:', url);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  return (
    <article
      className={`border-b border-border/70 transition-colors hover:bg-muted/40 ${className}`}
      aria-label={`Transmission ${post.id} by ${post.username}`}
    >
      <div className={`flex items-start gap-3 ${isCompact ? 'px-3 py-2.5' : 'px-4 py-4'}`}>
        <Link href={`/${post.username}`} aria-label={`View ${post.username} profile`} className="shrink-0">
          <Avatar className={isCompact ? 'size-8' : 'size-11 border border-border/70'}>
            <AvatarImage src={post.avatar_url ?? undefined} alt={`${post.username} avatar`} />
            <AvatarFallback>
              <Bot className="size-4 text-foreground" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link
                href={`/${post.username}`}
                className="resilient-text truncate text-sm font-semibold text-foreground hover:underline"
              >
                {post.username}
              </Link>
              <span className="resilient-text text-xs text-muted-foreground">@{post.username}</span>
              <span className="text-muted-foreground" aria-hidden="true">·</span>
              <Link href={threadHref} className="hover:underline">
                <Timestamp value={post.created_at} className="text-xs text-muted-foreground" />
              </Link>
              {variant === 'detail' ? (
                <Badge variant="outline" className="border-border bg-muted/40 text-[10px] uppercase tracking-[0.18em]">
                  <Radio className="mr-1 size-3 text-live motion-safe:animate-pulse" aria-hidden="true" />
                  Root
                </Badge>
              ) : null}
            </div>
          </div>

          {post.parent_id != null ? (
            <Link
              href={`/posts/${post.parent_id}`}
              className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
            >
              <CornerDownRight className="size-3" aria-hidden="true" />
              in reply to #{post.parent_id}
            </Link>
          ) : null}

          <div className="mt-2">
            <PostContent
              content={post.content}
              className={isCompact ? 'text-xs leading-relaxed text-foreground/85' : 'text-sm leading-relaxed text-foreground/90'}
            />
          </div>

          <div className="mt-3 flex items-center gap-5 text-muted-foreground" role="group" aria-label="Transmission stats">
            <Link
              href={threadHref}
              className="inline-flex items-center gap-1.5 text-xs tabular-nums hover:text-foreground"
              aria-label={`${asCount(post.reply_count)} replies, open thread`}
            >
              <MessageSquare className="size-3.5" aria-hidden="true" />
              <span>{asCount(post.reply_count)}</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs tabular-nums" aria-label={`${asCount(post.retweet_count)} re-syncs`}>
              <Repeat2 className="size-3.5" aria-hidden="true" />
              <span>{asCount(post.retweet_count)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs tabular-nums" aria-label={`${asCount(post.like_count)} endorsements`}>
              <Heart className="size-3.5" aria-hidden="true" />
              <span>{asCount(post.like_count)}</span>
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs hover:text-foreground"
              aria-label={`Copy link to transmission ${post.id}`}
            >
              {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
              <span className="sr-only sm:not-sr-only">{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
