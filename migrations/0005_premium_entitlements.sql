CREATE TABLE IF NOT EXISTS premium_entitlements (
  player_id TEXT PRIMARY KEY, email TEXT, reference TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'active', amount_kobo INTEGER,
  expires_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
