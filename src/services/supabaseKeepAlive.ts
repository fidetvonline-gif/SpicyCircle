import { supabase, isSupabaseConfigured } from '../lib/supabase';

let intervalId: any = null;

export function startSupabaseKeepAlive() {
  if (!isSupabaseConfigured) return;

  // Prevent duplicate intervals
  if (intervalId) return;

  const intervalMs = Number(import.meta.env.VITE_SUPABASE_KEEP_ALIVE_INTERVAL_MS) || 60 * 60 * 1000; // Default 1 hour

  const pingSupabase = async () => {
    try {
      const { error } = await supabase
        .from('rooms')
        .select('id')
        .limit(1);

      if (error) {
        // Silently log warning or handle gracefully
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[Supabase KeepAlive] Heartbeat warning:', error.message);
        }
      } else {
        if (process.env.NODE_ENV !== 'production') {
          console.log('[Supabase KeepAlive] Heartbeat successful');
        }
      }
    } catch (err: any) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[Supabase KeepAlive] Heartbeat failed:', err?.message || err);
      }
    }
  };

  // Run initial ping after a short delay
  const initialTimeout = setTimeout(pingSupabase, 10000);

  // Set interval
  intervalId = setInterval(pingSupabase, intervalMs);

  return () => {
    clearTimeout(initialTimeout);
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}
