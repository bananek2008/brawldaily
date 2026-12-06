CREATE TABLE IF NOT EXISTS updates (
  id bigserial PRIMARY KEY,
  title text NOT NULL,
  summary text NOT NULL,
  source_url text NOT NULL,
  source_name text NOT NULL,
  published_on date NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'published',
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION bc_ledger_append_only() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('app.allow_ledger_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'bc_ledger is append-only';
END;
$$ LANGUAGE plpgsql;
