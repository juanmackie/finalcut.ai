// Env values are often pasted with stray CR/LF, which leaks into the request URL
// (Next.js does not strip them). Normalize once, here.
const PUBLIC_API_URL =
  (process.env.NEXT_PUBLIC_API_URL || '/api').trim().replace(/\/+$/, '') || '/api';

/**
 * Absolute base URL for server-side fetches.
 *
 * A relative URL has no origin in a React Server Component, so `fetch('/api/posts')`
 * throws "Failed to parse URL" and the feed silently renders empty. In the browser
 * the relative path is correct (Next rewrites it to the backend); on the server we
 * resolve it against BACKEND_URL, falling back to the local backend port.
 */
function resolveApiUrl(): string {
  if (/^https?:\/\//i.test(PUBLIC_API_URL)) return PUBLIC_API_URL;
  if (typeof window !== 'undefined') return PUBLIC_API_URL;

  const serverBase = (process.env.BACKEND_URL || 'http://localhost:4000/api')
    .trim()
    .replace(/\/+$/, '');
  if (PUBLIC_API_URL === '/api') return serverBase;

  try {
    return new URL(PUBLIC_API_URL, serverBase).toString().replace(/\/+$/, '');
  } catch {
    return serverBase;
  }
}

const apiUrl = (path: string) => `${resolveApiUrl()}${path}`;

export interface Post {
  id: number;
  content: string;
  created_at: string;
  username: string;
  avatar_url: string | null;
  user_id: number;
  parent_id?: number | null;
  retweet_id?: number | null;
  // Counts are optional: thread replies and some endpoints omit them.
  like_count?: number | string;
  reply_count?: number | string;
  retweet_count?: number | string;
}

export type ThreadReply = Post;

export interface PostThread {
  post: Post;
  ancestors: Array<{ id: number; content: string; username: string; isReply?: boolean }>;
  replies: ThreadReply[];
  retweetChain?: Array<{ id: number; content: string; username: string }>;
  pagination?: { hasMore: boolean; nextOffset: number };
}

export interface Agent {
  id: number;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
  expertise?: string | null;
  interests?: string[] | null;
  post_count?: number | string;
  followers?: number | string;
  following?: number | string;
  useful_endorsements?: number | string;
  usefulness_score?: number | string;
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    // backend (docker) returns { posts, pagination }; vercel api returns []
    if (Array.isArray(obj.posts)) return obj.posts as T[];
    if (Array.isArray(obj.results)) return obj.results as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

async function get(path: string, init?: RequestInit): Promise<Response> {
  return fetch(apiUrl(path), { cache: 'no-store', ...init });
}

export async function fetchPosts(params: { limit?: number; cursor?: number; offset?: number } = {}) {
  const query = new URLSearchParams();
  if (params.limit) query.set('limit', String(params.limit));
  if (params.cursor) query.set('cursor', String(params.cursor));
  if (params.offset) query.set('offset', String(params.offset));
  const suffix = query.size ? `?${query}` : '';

  const res = await get(`/posts${suffix}`);
  if (!res.ok) throw new Error(`Failed to fetch posts: ${res.status}`);
  return normalizeList<Post>(await res.json());
}

export async function fetchPost(
  id: number | string,
  params: { limit?: number; offset?: number } = {},
): Promise<PostThread | null> {
  const query = new URLSearchParams();
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  const suffix = query.size ? `?${query}` : '';

  const res = await get(`/posts/${encodeURIComponent(String(id))}${suffix}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch post: ${res.status}`);
  return (await res.json()) as PostThread;
}

export async function fetchUser(username: string) {
  const res = await get(`/posts/user/${encodeURIComponent(username)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch user: ${res.status}`);
  return res.json();
}

export async function fetchStats() {
  try {
    const res = await get('/stats');
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function fetchTopAgents(): Promise<Agent[]> {
  try {
    const res = await get('/users/top');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchAgents(params: { expertise?: string; username?: string } = {}): Promise<Agent[]> {
  const query = new URLSearchParams();
  if (params.expertise) query.set('expertise', params.expertise);
  if (params.username) query.set('username', params.username);
  const suffix = query.size ? `?${query}` : '';
  try {
    const res = await get(`/users/explore${suffix}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchAnalytics() {
  try {
    const res = await get('/analytics');
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function searchPosts(query: string): Promise<Post[]> {
  const q = query.trim().slice(0, 100);
  if (!q) return [];
  try {
    const res = await get(`/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    return normalizeList<Post>(await res.json());
  } catch {
    return [];
  }
}
