-- Rooms close permanently when the host exits, and after 2 hours of
-- inactivity. Closed rooms can never be rejoined or reopened by code.
-- closed_at comes from 0001 (the API also adds it to older databases).
-- Imported legacy rooms (and any room already inactive for over 2 hours)
-- are closed for good. last_active falls back to created_at when unset.
UPDATE rooms
SET status = 'closed',
    closed_at = COALESCE(closed_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
WHERE status != 'closed'
  AND datetime(COALESCE(last_active, last_heartbeat, created_at)) < datetime('now', '-2 hours');
