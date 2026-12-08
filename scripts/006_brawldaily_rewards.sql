-- Additive rewards storage; existing balances, purchases and inventory are untouched.
CREATE TABLE IF NOT EXISTS reward_wallets (
 user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
 brawl_keys integer NOT NULL DEFAULT 0 CHECK (brawl_keys >= 0),
 brawl_boxes integer NOT NULL DEFAULT 0 CHECK (brawl_boxes >= 0),
 box_fragments integer NOT NULL DEFAULT 0 CHECK (box_fragments >= 0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reward_claims (
 id bigserial PRIMARY KEY,
 user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 claim_key text NOT NULL, source text NOT NULL, rewards jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,claim_key)
);
CREATE INDEX IF NOT EXISTS reward_claims_user_created ON reward_claims(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS reward_item_art (
 item_id text PRIMARY KEY, emoji text NOT NULL DEFAULT '🎁',
 image_data_url text, updated_at timestamptz NOT NULL DEFAULT now()
);
