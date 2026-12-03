import { supabase } from '../lib/supabase';

let cachedOffsetMs = 0;
let hasFetchedServerTime = false;
let inFlightPromise: Promise<number> | null = null;

/**
 * Returns the cached difference (serverMs - clientMs) in milliseconds.
 */
export function getCachedClockOffsetMs(): number {
  return cachedOffsetMs;
}

/**
 * Estimates clock offset between Supabase Postgres server and client browser.
 * Falls back silently to 0 if the RPC is unavailable.
 */
export async function getServerClockOffsetMs(): Promise<number> {
  if (hasFetchedServerTime) return cachedOffsetMs;
  if (inFlightPromise) return inFlightPromise;

  inFlightPromise = (async () => {
    try {
      const t0 = Date.now();
      const { data, error } = await supabase.rpc('get_server_time');
      const t1 = Date.now();

      if (!error && typeof data === 'string') {
        const serverMs = new Date(data).getTime();
        if (!Number.isNaN(serverMs)) {
          cachedOffsetMs = serverMs - Math.round((t0 + t1) / 2);
          hasFetchedServerTime = true;
          return cachedOffsetMs;
        }
      }
    } catch {
      // Silently fall back to 0 when RPC isn't available yet
    } finally {
      inFlightPromise = null;
    }
    return cachedOffsetMs;
  })();

  return inFlightPromise;
}
