CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL DEFAULT 'group',
  intimacy_level INTEGER NOT NULL DEFAULT 1,
  categories TEXT NOT NULL DEFAULT '[]',
  host_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TEXT NOT NULL,
  last_active TEXT,
  last_heartbeat TEXT,
  closed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code);
CREATE TABLE IF NOT EXISTS players (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_host INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  typing_until TEXT,
  PRIMARY KEY (room_id, player_id)
);
CREATE TABLE IF NOT EXISTS game_state (
  room_id TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
