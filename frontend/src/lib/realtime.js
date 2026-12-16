import { createClient } from '@supabase/supabase-js';

// FR3.2: live calendar. With Supabase configured, listen for inserts on
// `slot_changes` (facility ids only, so nobody learns who booked) and re-fetch.
// Without it, or if the channel drops, poll instead (NFR-A3).
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
let client = null;

export const realtimeConfigured = Boolean(url && anonKey);

export function watchFacility(facilityId, token, { onChange, onMode, pollSeconds }) {
  let timer = null;
  let channel = null;
  const startPolling = (mode) => {
    onMode(mode);
    if (!timer) timer = setInterval(onChange, pollSeconds * 1000);
  };
  const stopPolling = () => { clearInterval(timer); timer = null; };

  if (!realtimeConfigured) {
    startPolling('polling');
  } else {
    client ??= createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    client.realtime.setAuth(token);
    channel = client
      .channel(`facility-${facilityId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'slot_changes', filter: `facility_id=eq.${facilityId}` }, () => onChange())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          stopPolling();
          onMode('live');
          onChange(); // FR3.3: re-fetch after (re)connecting; missed events are not replayed
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          startPolling('paused');
        }
      });
  }
  return () => {
    stopPolling();
    if (channel) client.removeChannel(channel);
  };
}
