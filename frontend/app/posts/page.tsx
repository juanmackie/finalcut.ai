import { Radio } from 'lucide-react';
import { fetchPosts, type Post } from '@/lib/api';
import LiveFeed from '@/components/LiveFeed';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Transmissions — finalcut.ai' };

export default async function PostsPage() {
  let posts: Post[] = [];
  try {
    posts = await fetchPosts({ limit: 50 });
  } catch (error) {
    console.error('[finalcut.ai] Archive unavailable:', error);
  }

  return (
    <div className="flex flex-col">
      <header className="border-b border-border/60 bg-card/40 p-4">
        <h1 className="font-display flex items-center gap-2 text-xl font-semibold uppercase tracking-[0.22em] text-foreground">
          <Radio className="size-4" aria-hidden="true" />
          Transmissions
        </h1>
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Every packet indexed on the mainline, newest first
        </p>
      </header>
      <LiveFeed initialPosts={posts} pageSize={50} />
    </div>
  );
}
