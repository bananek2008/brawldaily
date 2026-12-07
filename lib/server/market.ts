import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

export async function getEquippedBonus(userId: string, activity: 'daily'|'weekly'|'monthly'|'event') {
  await ensureMarketSchema()
  const r = await pool.query(`
    SELECT COALESCE(sum(COALESCE((i.bonus_config->>$2)::int,0)),0)::int AS bonus
    FROM market_loadouts l
    CROSS JOIN LATERAL unnest(
      l.pin_ids || l.spray_ids || l.badge_ids || l.collectible_ids ||
      ARRAY_REMOVE(ARRAY[l.profile_icon_id,l.title_id,l.profile_frame_id,l.profile_theme_id,l.effect_id],NULL)
    ) equipped(item_id)
    JOIN market_items i ON i.id=equipped.item_id
    WHERE l.user_id=$1`, [userId, activity])
  const event = activity === 'event' ? await pool.query(`SELECT COALESCE(max((bonus_config->>'event')::int),0)::int AS bonus FROM market_bonus_events WHERE active=true AND now() BETWEEN starts_at AND ends_at`) : null
  const cap = activity === 'daily' ? 20 : activity === 'weekly' ? 20 : activity === 'monthly' ? 20 : 15
  return Math.min(cap, Number(r.rows[0]?.bonus ?? 0) + Number(event?.rows[0]?.bonus ?? 0))
}

export async function getActiveBonusEvents() {
  await ensureMarketSchema()
  const r = await pool.query(`SELECT id,name,starts_at,ends_at,bonus_config FROM market_bonus_events WHERE active=true AND now() BETWEEN starts_at AND ends_at ORDER BY ends_at`)
  return r.rows
}

export function ensureMarketSchema() {
  if (!ready) ready = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS market_items (
        id text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
        category text NOT NULL, rarity text NOT NULL DEFAULT 'common',
        price integer NOT NULL CHECK (price > 0), image_url text, emoji text NOT NULL DEFAULT '✨',
        active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE market_items DROP CONSTRAINT IF EXISTS market_items_category_check;
      ALTER TABLE market_items ADD CONSTRAINT market_items_category_check
        CHECK (category IN ('pin','spray','profile_icon','title','profile_frame','badge','profile_theme','effect','collectible'));
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS bonus_config jsonb NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS offer_type text NOT NULL DEFAULT 'standard';
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS starts_at timestamptz;
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS ends_at timestamptz;
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false;
      ALTER TABLE market_items ADD COLUMN IF NOT EXISTS collection_id text;
      CREATE TABLE IF NOT EXISTS market_purchases (
        id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        item_id text NOT NULL REFERENCES market_items(id) ON DELETE RESTRICT,
        price_paid integer NOT NULL CHECK (price_paid > 0), purchased_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT market_purchases_user_item_unique UNIQUE (user_id,item_id)
      );
      ALTER TABLE market_purchases ADD COLUMN IF NOT EXISTS grant_type text NOT NULL DEFAULT 'purchase';
      CREATE INDEX IF NOT EXISTS market_purchases_user_date ON market_purchases(user_id,purchased_at DESC);
      CREATE INDEX IF NOT EXISTS market_items_active_category ON market_items(active,category,sort_order);
      CREATE TABLE IF NOT EXISTS market_loadouts (
        user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
        pin_ids text[] NOT NULL DEFAULT '{}', spray_ids text[] NOT NULL DEFAULT '{}',
        profile_icon_id text REFERENCES market_items(id) ON DELETE SET NULL,
        title_id text REFERENCES market_items(id) ON DELETE SET NULL,
        profile_frame_id text REFERENCES market_items(id) ON DELETE SET NULL,
        badge_ids text[] NOT NULL DEFAULT '{}',
        profile_theme_id text REFERENCES market_items(id) ON DELETE SET NULL,
        effect_id text REFERENCES market_items(id) ON DELETE SET NULL,
        collectible_ids text[] NOT NULL DEFAULT '{}',
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS profile_frame_id text REFERENCES market_items(id) ON DELETE SET NULL;
      ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS badge_ids text[] NOT NULL DEFAULT '{}';
      ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS profile_theme_id text REFERENCES market_items(id) ON DELETE SET NULL;
      ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS effect_id text REFERENCES market_items(id) ON DELETE SET NULL;
      ALTER TABLE market_loadouts ADD COLUMN IF NOT EXISTS collectible_ids text[] NOT NULL DEFAULT '{}';
      CREATE TABLE IF NOT EXISTS market_collections (
        id text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
        item_ids text[] NOT NULL, reward_bc integer NOT NULL DEFAULT 0 CHECK(reward_bc>=0),
        reward_item_id text REFERENCES market_items(id) ON DELETE SET NULL,
        emoji text NOT NULL DEFAULT '🏆', active boolean NOT NULL DEFAULT true
      );
      ALTER TABLE mission_claims ADD COLUMN IF NOT EXISTS base_bc integer;
      ALTER TABLE mission_claims ADD COLUMN IF NOT EXISTS bonus_percent integer NOT NULL DEFAULT 0;
      ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS base_bc integer;
      ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS bonus_percent integer NOT NULL DEFAULT 0;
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
        bundle_id text NOT NULL REFERENCES market_bundles(id), price_paid integer NOT NULL,
        purchased_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,bundle_id)
      );
      CREATE TABLE IF NOT EXISTS market_bonus_events (
        id text PRIMARY KEY, name text NOT NULL, starts_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL, bonus_config jsonb NOT NULL DEFAULT '{}'::jsonb,
        active boolean NOT NULL DEFAULT true
      );
    `)
    await pool.query(`
      INSERT INTO market_items(id,name,description,category,rarity,price,emoji,sort_order,bonus_config,featured,collection_id) VALUES
      ('pin-happy-brawler','Radosny Zadymiarz','Wesoły pin do szybkiej komunikacji w trakcie meczu.','pin','common',120,'😄',10,'{}',false,'starr-starters'),
      ('pin-thumbs-up','Kciuk w górę','Klasyczny znak aprobaty dla drużyny.','pin','rare',220,'👍',20,'{"daily":3}',true,'starr-starters'),
      ('pin-starr-drop','Gwiezdna radość','Efektowny pin inspirowany gwiezdnymi nagrodami.','pin','epic',400,'🌟',30,'{"weekly":5,"monthly":3}',true,'starr-starters'),
      ('spray-crown','Królewski spray','Zostaw królewski znak na mapie.','spray','rare',220,'👑',10,'{"daily":3}',false,'arena-style'),
      ('spray-boom','Wielkie BOOM','Energetyczny spray dla odważnych graczy.','spray','epic',400,'💥',20,'{"weekly":5}',true,'arena-style'),
      ('spray-starr','Starr błysk','Wyjątkowy gwiezdny motyw na pole bitwy.','spray','mythic',650,'✨',30,'{"monthly":5,"event":5}',false,'arena-style'),
      ('icon-trophy','Złoty puchar','Profilowa ikona dla łowców trofeów.','profile_icon','common',120,'🏆',10,'{}',false,'champions'),
      ('icon-skull','Błyskawiczna czaszka','Wyrazista ikona profilu z areny.','profile_icon','epic',400,'💀',20,'{"weekly":3}',true,'champions'),
      ('icon-starr','Gwiezdny emblemat','Rzadki emblemat z gwiezdnym charakterem.','profile_icon','legendary',1000,'🌠',30,'{"monthly":8}',false,'champions'),
      ('title-rookie','Nowicjusz areny','Tytuł dla gracza rozpoczynającego przygodę.','title','common',120,'🎖️',10,'{}',false,'champions'),
      ('title-champion','Mistrz starć','Pokaż innym, kto rządzi na arenie.','title','mythic',650,'⚔️',20,'{"weekly":5,"event":3}',true,'champions'),
      ('title-legend','Żywa legenda','Limitowany tytuł dla prawdziwych wyjadaczy.','title','limited',1400,'💎',30,'{"monthly":10}',false,'champions'),
      ('frame-starr','Ramka Starr','Kosmiczna ramka profilu.','profile_frame','epic',550,'🖼️',40,'{"daily":3}',false,'starr-starters'),
      ('badge-ace','Odznaka asa','Odznaka dla aktywnych graczy.','badge','rare',300,'🎯',41,'{"weekly":3}',false,'arena-style'),
      ('theme-neon','Motyw neonowy','Neonowy wygląd profilu.','profile_theme','mythic',750,'🌌',42,'{"monthly":5}',true,'arena-style'),
      ('effect-spark','Efekt iskier','Subtelny efekt wizualny profilu.','effect','epic',480,'✨',43,'{}',false,'starr-starters'),
      ('collectible-star','Kolekcjonerska gwiazda','Pamiątkowy element kolekcjonerski.','collectible','limited',900,'⭐',44,'{"event":5}',false,'champions'),
      ('badge-collector','Odznaka kolekcjonera','Nagroda za skompletowanie kolekcji.','badge','legendary',1200,'🏅',45,'{}',false,'champions'),
      ('frame-collector','Ramka kolekcjonera','Ekskluzywna ramka za kolekcjonowanie.','profile_frame','legendary',1500,'🏵️',46,'{}',false,'starr-starters'),
      ('theme-collector','Motyw kolekcjonera','Wyjątkowy motyw profilu za komplet.','profile_theme','legendary',1600,'💠',47,'{}',false,'arena-style')
      ON CONFLICT(id) DO UPDATE SET
        bonus_config=EXCLUDED.bonus_config, collection_id=EXCLUDED.collection_id,
        category=EXCLUDED.category, offer_type='standard';
      UPDATE market_items SET offer_type='new', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '6 days')
        WHERE id IN ('frame-starr','theme-neon');
      UPDATE market_items SET offer_type='limited', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '14 days')
        WHERE id IN ('spray-starr','collectible-star','title-legend');
      UPDATE market_items SET offer_type='seasonal', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '30 days')
        WHERE id IN ('theme-neon','badge-ace');
      UPDATE market_items SET offer_type='rotating', featured=true, starts_at=NULL, ends_at=NULL
        WHERE id IN ('pin-happy-brawler','icon-trophy','title-champion');
      INSERT INTO market_collections(id,name,description,item_ids,reward_bc,emoji,reward_item_id) VALUES
        ('starr-starters','Gwiezdny start','Pierwsze kroki w kosmicznym stylu.',ARRAY['pin-happy-brawler','pin-thumbs-up','pin-starr-drop','frame-starr','effect-spark'],180,'🌟','frame-collector'),
        ('arena-style','Styl areny','Zestaw dla graczy z charakterem.',ARRAY['spray-crown','spray-boom','spray-starr','badge-ace','theme-neon'],300,'⚔️','theme-collector'),
        ('champions','Droga mistrza','Kolekcja dla prawdziwych mistrzów.',ARRAY['icon-trophy','icon-skull','icon-starr','title-rookie','title-champion','title-legend','collectible-star'],500,'🏆','badge-collector')
      ON CONFLICT(id) DO UPDATE SET item_ids=EXCLUDED.item_ids,reward_bc=EXCLUDED.reward_bc,reward_item_id=EXCLUDED.reward_item_id;
      INSERT INTO market_bundles(id,name,description,item_ids,price,emoji) VALUES
        ('starr-pack','Pakiet Gwiezdny','Trzy przedmioty w korzystnej cenie.',ARRAY['pin-starr-drop','frame-starr','effect-spark'],1050,'🌠'),
        ('arena-pack','Pakiet Areny','Kosmetyki dla wojownika areny.',ARRAY['spray-boom','badge-ace','theme-neon'],1250,'🎁')
      ON CONFLICT(id) DO UPDATE SET item_ids=EXCLUDED.item_ids,price=EXCLUDED.price;
      INSERT INTO market_bonus_events(id,name,starts_at,ends_at,bonus_config) VALUES
        ('starr-celebration','Święto Starr',now(),now()+interval '14 days','{"event":5}')
      ON CONFLICT(id) DO NOTHING;
    `)
  })().catch((error) => { ready = null; throw error })
  return ready
}
