'use client';

import { useEffect, useRef } from 'react';

/**
 * Run `callback` every `intervalMs` while the tab is visible.
 *
 * Hidden tabs skip the work, and becoming visible again fires one immediate
 * refresh instead of waiting for the next tick. The latest callback is kept in a
 * ref so callers do not need to memoize it to avoid restarting the timer.
 */
export function usePoll(
  callback: () => void | Promise<void>,
  intervalMs: number,
  enabled = true,
): void {
  const saved = useRef(callback);

  useEffect(() => {
    saved.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    const tick = () => {
      if (document.visibilityState === 'visible') void saved.current();
    };

    const timer = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs, enabled]);
}
