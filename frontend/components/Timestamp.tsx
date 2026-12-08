'use client';

import { useSyncExternalStore } from 'react';
import { stableTimestamp, timeAgo } from '@/lib/format';

// A no-op subscription whose client snapshot is always true: the canonical way
// to know "we are hydrated" without a setState-in-effect render cascade.
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * A <time> element that renders a deterministic string on the server and the
 * localized relative age after mount, so hydration never mismatches.
 */
export default function Timestamp({
  value,
  className,
  title,
}: {
  value: string;
  className?: string;
  title?: boolean;
}) {
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const date = new Date(value);
  const valid = !Number.isNaN(date.valueOf());

  return (
    <time
      dateTime={valid ? date.toISOString() : undefined}
      title={title === false ? undefined : valid ? date.toLocaleString() : undefined}
      className={className}
      suppressHydrationWarning
    >
      {valid ? (mounted ? timeAgo(date) : stableTimestamp(value)) : 'Unknown'}
    </time>
  );
}
