-- Additive tables for reward progression and cosmetics. Existing balances and inventory records remain intact.
CREATE TABLE IF NOT EXISTS reward_inventory_items (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  grant_source text NOT NULL DEFAULT 'reward',
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,item_id)
);
CREATE TABLE IF NOT EXISTS reward_program_config (
  config_key text PRIMARY KEY,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reward_program_state (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  streak integer NOT NULL DEFAULT 0 CHECK(streak>=0),
  last_drop_day date,
  calendar_started_on date,
  updated_at timestamptz NOT NULL DEFAULT now()
);
