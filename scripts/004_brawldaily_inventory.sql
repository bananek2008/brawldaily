-- BrawlDaily Market inventory and profile loadout extension.
-- Safe to run repeatedly; does not create a second wallet or purchase system.
CREATE TABLE IF NOT EXISTS market_loadouts (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  pin_ids text[] NOT NULL DEFAULT '{}',
  spray_ids text[] NOT NULL DEFAULT '{}',
  profile_icon_id text REFERENCES market_items(id) ON DELETE SET NULL,
  title_id text REFERENCES market_items(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
