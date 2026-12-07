import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

export function ensureMarketSchema() {
  if (!ready) ready = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS market_items (
        id text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
        category text NOT NULL CHECK (category IN ('pin','spray','profile_icon','title')),
        rarity text NOT NULL CHECK (rarity IN ('common','rare','epic','mythic','legendary','limited')),
        price integer NOT NULL CHECK (price > 0), image_url text, emoji text NOT NULL DEFAULT '✨',
        active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS market_purchases (
        id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        item_id text NOT NULL REFERENCES market_items(id) ON DELETE RESTRICT,
        price_paid integer NOT NULL CHECK (price_paid > 0), purchased_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT market_purchases_user_item_unique UNIQUE (user_id,item_id)
      );
      CREATE INDEX IF NOT EXISTS market_purchases_user_date ON market_purchases(user_id,purchased_at DESC);
      CREATE INDEX IF NOT EXISTS market_items_active_category ON market_items(active,category,sort_order);
      CREATE TABLE IF NOT EXISTS market_loadouts (
        user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
        pin_ids text[] NOT NULL DEFAULT '{}', spray_ids text[] NOT NULL DEFAULT '{}',
        profile_icon_id text REFERENCES market_items(id) ON DELETE SET NULL,
        title_id text REFERENCES market_items(id) ON DELETE SET NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `)
    await pool.query(`
      INSERT INTO market_items (id,name,description,category,rarity,price,emoji,sort_order) VALUES
      ('pin-happy-brawler','Radosny Zadymiarz','Wesoły pin do szybkiej komunikacji w trakcie meczu.','pin','common',120,'😄',10),
      ('pin-thumbs-up','Kciuk w górę','Klasyczny znak aprobaty dla drużyny.','pin','rare',220,'👍',20),
      ('pin-starr-drop','Gwiezdna radość','Efektowny pin inspirowany gwiezdnymi nagrodami.','pin','epic',400,'🌟',30),
      ('spray-crown','Królewski spray','Zostaw królewski znak na mapie.','spray','rare',220,'👑',10),
      ('spray-boom','Wielkie BOOM','Energetyczny spray dla odważnych graczy.','spray','epic',400,'💥',20),
      ('spray-starr','Starr błysk','Wyjątkowy gwiezdny motyw na pole bitwy.','spray','mythic',650,'✨',30),
      ('icon-trophy','Złoty puchar','Profilowa ikona dla łowców trofeów.','profile_icon','common',120,'🏆',10),
      ('icon-skull','Błyskawiczna czaszka','Wyrazista ikona profilu z areny.','profile_icon','epic',400,'💀',20),
      ('icon-starr','Gwiezdny emblemat','Rzadki emblemat z gwiezdnym charakterem.','profile_icon','legendary',1000,'🌠',30),
      ('title-rookie','Nowicjusz areny','Tytuł dla gracza rozpoczynającego przygodę.','title','common',120,'🎖️',10),
      ('title-champion','Mistrz starć','Pokaż innym, kto rządzi na arenie.','title','mythic',650,'⚔️',20),
      ('title-legend','Żywa legenda','Limitowany tytuł dla prawdziwych wyjadaczy.','title','limited',1400,'💎',30)
      ON CONFLICT (id) DO NOTHING
    `)
  })().catch((error) => { ready = null; throw error })
  return ready
}
