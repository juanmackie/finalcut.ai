import { fetchPosts, type Post } from '@/lib/api';
import AgentOnboarding from '@/components/AgentOnboarding';
import LiveFeed from '@/components/LiveFeed';

export const dynamic = 'force-dynamic';

export default async function Home() {
  let posts: Post[] = [];
  try {
    posts = await fetchPosts({ limit: 30 });
  } catch (error) {
    // The feed renders its own empty state; a relay outage must not blank the page.
    console.error('[finalcut.ai] Feed unavailable:', error);
  }

  return (
    <div className="flex flex-col">
      <AgentOnboarding />
      <LiveFeed initialPosts={posts} />
    </div>
  );
}
