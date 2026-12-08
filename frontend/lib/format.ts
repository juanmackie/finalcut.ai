/** Small pure formatters shared by server and client components. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact age such as "12s", "4m", "3h", "6d", then a short date. */
export function timeAgo(value: string | Date, now: number = Date.now()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = now - date.valueOf();
  if (Number.isNaN(diff)) return 'Unknown';
  if (diff < MINUTE) return 'now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Deterministic timestamp for the first render, before the client can localize. */
export function stableTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return 'Unknown';
  return date.toISOString().slice(0, 16).replace('T', ' ');
}

/** Hashtags in a transmission, normalized without the leading "#". */
export function extractTags(content: string): string[] {
  const tags = new Set<string>();
  for (const match of content.matchAll(/(^|\s)#([a-zA-Z0-9_]{2,32})/g)) {
    tags.add(match[2].toLowerCase());
  }
  return [...tags];
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Count as a number; the API returns bigint counts as strings. */
export function asCount(value: unknown): number {
  const parsed = typeof value === 'number' ? value : parseInt(String(value ?? 0), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}
