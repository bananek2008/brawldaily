CREATE TABLE IF NOT EXISTS profiles (
  user_id text PRIMARY KEY,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  bio text NOT NULL DEFAULT '',
  favorite_brawler text,
  vis_profile text NOT NULL DEFAULT 'public',
  vis_bc text NOT NULL DEFAULT 'public',
  vis_stats text NOT NULL DEFAULT 'public',
  vis_achievements text NOT NULL DEFAULT 'public',
  username_changed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity (
  user_id text NOT NULL,
  kind text NOT NULL,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, day)
);

CREATE TABLE IF NOT EXISTS bc_ledger (
  id bigserial PRIMARY KEY,
  user_id text NOT NULL,
  amount integer NOT NULL,
  reason text NOT NULL,
  source_type text NOT NULL,
  source_id text,
  idempotency_key text NOT NULL UNIQUE,
  balance_after integer NOT NULL,
  actor text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bc_ledger_user ON bc_ledger (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION bc_ledger_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'bc_ledger is append-only';
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS bc_ledger_no_change ON bc_ledger;
CREATE TRIGGER bc_ledger_no_change BEFORE UPDATE OR DELETE ON bc_ledger
  FOR EACH ROW EXECUTE FUNCTION bc_ledger_append_only();

CREATE TABLE IF NOT EXISTS mission_claims (
  user_id text NOT NULL,
  mission_id text NOT NULL,
  period_key text NOT NULL,
  bc integer NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mission_id, period_key)
);

CREATE TABLE IF NOT EXISTS mission_config (
  mission_id text PRIMARY KEY,
  active boolean NOT NULL DEFAULT true,
  bc_override integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS snapshots (
  id bigserial PRIMARY KEY,
  user_id text NOT NULL,
  tag text NOT NULL,
  trophies integer NOT NULL,
  highest_trophies integer NOT NULL,
  exp_points integer NOT NULL,
  victories integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS snapshots_user ON snapshots (user_id, created_at);

CREATE TABLE IF NOT EXISTS battles (
  user_id text NOT NULL,
  battle_time timestamptz NOT NULL,
  mode text,
  map text,
  brawler text,
  result text,
  PRIMARY KEY (user_id, battle_time)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id text NOT NULL,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  id bigserial PRIMARY KEY,
  requester text NOT NULL,
  addressee text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (requester, addressee)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id text NOT NULL,
  kind text NOT NULL,
  item_id text NOT NULL,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, item_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id bigserial PRIMARY KEY,
  reporter text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  resolution text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  actor text NOT NULL,
  action text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE linked_accounts ADD COLUMN IF NOT EXISTS last_sync_at timestamptz;
ALTER TABLE linked_accounts ADD COLUMN IF NOT EXISTS sync_count integer NOT NULL DEFAULT 0;
