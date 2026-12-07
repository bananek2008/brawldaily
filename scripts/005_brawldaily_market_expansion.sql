-- BrawlDaily Market stages 3 and 4: bonuses, cosmetics, rotations, bundles and collections.
-- The runtime bootstrap in lib/server/market.ts applies the same idempotent DDL on first use.
ALTER TABLE market_items DROP CONSTRAINT IF EXISTS market_items_category_check;
UPDATE market_items SET category='archived',active=false WHERE category NOT IN ('pin','spray','profile_icon','title','profile_theme','archived');
ALTER TABLE market_items ADD CONSTRAINT market_items_category_check
  CHECK (category IN ('pin','spray','profile_icon','title','profile_theme','archived'));
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS bonus_config jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS offer_type text NOT NULL DEFAULT 'standard';
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS starts_at timestamptz;
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS ends_at timestamptz;
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false;
ALTER TABLE market_items ADD COLUMN IF NOT EXISTS collection_id text;
ALTER TABLE market_purchases ADD COLUMN IF NOT EXISTS grant_type text NOT NULL DEFAULT 'purchase';
ALTER TABLE mission_claims ADD COLUMN IF NOT EXISTS base_bc integer;
ALTER TABLE mission_claims ADD COLUMN IF NOT EXISTS bonus_percent integer NOT NULL DEFAULT 0;
ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS base_bc integer;
ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS bonus_percent integer NOT NULL DEFAULT 0;

ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS profile_frame_id text REFERENCES market_items(id) ON DELETE SET NULL;
ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS badge_ids text[] NOT NULL DEFAULT '{}';
ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS profile_theme_id text REFERENCES market_items(id) ON DELETE SET NULL;
ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS effect_id text REFERENCES market_items(id) ON DELETE SET NULL;
ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS collectible_ids text[] NOT NULL DEFAULT '{}';
-- Retired cosmetics remain archived in purchase history; their old loadout slots are no longer rendered or eligible for bonuses.
UPDATE market_loadouts SET badge_ids='{}',collectible_ids='{}',profile_frame_id=NULL,effect_id=NULL
WHERE cardinality(badge_ids)>0 OR cardinality(collectible_ids)>0 OR profile_frame_id IS NOT NULL OR effect_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS market_collections (
  id text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
  item_ids text[] NOT NULL, reward_bc integer NOT NULL DEFAULT 0 CHECK(reward_bc>=0),
  reward_item_id text REFERENCES market_items(id) ON DELETE SET NULL,
  emoji text NOT NULL DEFAULT '🏆', active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS market_collection_claims (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  collection_id text NOT NULL REFERENCES market_collections(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,collection_id)
);
CREATE TABLE IF NOT EXISTS market_bundles (
  id text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
  item_ids text[] NOT NULL, price integer NOT NULL CHECK(price>0),
  active boolean NOT NULL DEFAULT true, starts_at timestamptz, ends_at timestamptz,
  emoji text NOT NULL DEFAULT '🎁'
);
CREATE TABLE IF NOT EXISTS market_bundle_purchases (
  id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  bundle_id text NOT NULL REFERENCES market_bundles(id), price_paid integer NOT NULL CHECK(price_paid>0),
  purchased_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,bundle_id)
);
CREATE TABLE IF NOT EXISTS market_bonus_events (
  id text PRIMARY KEY, name text NOT NULL, starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL, bonus_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true
);
