-- Player avatar (emoji) shown in lobby/game. API also adds this column
-- automatically to databases created before it existed.
ALTER TABLE players ADD COLUMN avatar TEXT;
