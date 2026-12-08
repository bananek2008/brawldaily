import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

export async function getEquippedBonus(userId: string, activity: 'daily'|'weekly'|'monthly'|'event') {
  await ensureMarketSchema()
  const r = await pool.query(`
    SELECT COALESCE(sum(COALESCE((i.bonus_config->>$2)::int,0)),0)::int AS bonus
    FROM market_loadouts l
    CROSS JOIN LATERAL unnest(
      l.pin_ids || l.spray_ids ||
      ARRAY_REMOVE(ARRAY[l.profile_icon_id,l.title_id,l.profile_theme_id],NULL)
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
      UPDATE market_items SET category='archived',active=false WHERE category NOT IN ('pin','spray','profile_icon','title','profile_theme','archived');
      ALTER TABLE market_items ADD CONSTRAINT market_items_category_check
        CHECK (category IN ('pin','spray','profile_icon','title','profile_theme','archived'));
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
      UPDATE market_items SET active=false WHERE category IN ('profile_frame','badge','effect','collectible');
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
      UPDATE market_loadouts SET badge_ids='{}',collectible_ids='{}',profile_frame_id=NULL,effect_id=NULL
        WHERE cardinality(badge_ids)>0 OR cardinality(collectible_ids)>0 OR profile_frame_id IS NOT NULL OR effect_id IS NOT NULL;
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
      ('theme-neon','Motyw neonowy','Neonowy wygląd profilu.','profile_theme','mythic',750,'🌌',42,'{"monthly":5}',true,'arena-style'),
      ('theme-collector','Motyw kolekcjonera','Wyjątkowy motyw tła za komplet.','profile_theme','legendary',1600,'💠',47,'{}',false,'arena-style')
      ON CONFLICT(id) DO NOTHING;
      UPDATE market_items SET offer_type='new', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '6 days'), updated_at=clock_timestamp()
        WHERE id IN ('pin-starr-drop','spray-crown') AND offer_type='standard' AND updated_at=created_at;
      UPDATE market_items SET offer_type='limited', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '14 days'), updated_at=clock_timestamp()
        WHERE id IN ('spray-starr','title-legend','icon-starr') AND offer_type='standard' AND updated_at=created_at;
      UPDATE market_items SET offer_type='seasonal', starts_at=COALESCE(starts_at,now()-interval '1 day'), ends_at=COALESCE(ends_at,now()+interval '30 days'), updated_at=clock_timestamp()
        WHERE id IN ('theme-neon','theme-collector');
      UPDATE market_items SET offer_type='rotating', featured=true, starts_at=NULL, ends_at=NULL, updated_at=clock_timestamp()
        WHERE id IN ('pin-happy-brawler','icon-trophy','title-champion') AND offer_type='standard' AND updated_at=created_at;
      INSERT INTO market_items(id,name,description,category,rarity,price,emoji,sort_order,bonus_config,featured,collection_id) VALUES
      ('pin-04','O nie!','O nie! — wyjątkowy element kolekcji BrawlDaily.','pin','rare',162,'📌',103,'{}',false,NULL),
      ('pin-05','Zaskoczenie','Zaskoczenie — wyjątkowy element kolekcji BrawlDaily.','pin','rare',162,'📌',104,'{"weekly":5}',false,NULL),
      ('pin-06','Śmiech','Śmiech — wyjątkowy element kolekcji BrawlDaily.','pin','epic',162,'📌',105,'{}',false,NULL),
      ('pin-07','Smutek','Smutek — wyjątkowy element kolekcji BrawlDaily.','pin','epic',204,'📌',106,'{"monthly":5}',false,NULL),
      ('pin-08','Serce Starr','Serce Starr — wyjątkowy element kolekcji BrawlDaily.','pin','epic',204,'📌',107,'{}',false,NULL),
      ('pin-09','Kciuk w dół','Kciuk w dół — wyjątkowy element kolekcji BrawlDaily.','pin','mythic',204,'📌',108,'{}',false,NULL),
      ('pin-10','Cześć!','Cześć! — wyjątkowy element kolekcji BrawlDaily.','pin','mythic',246,'📌',109,'{"daily":3}',false,NULL),
      ('pin-11','Dziękuję','Dziękuję — wyjątkowy element kolekcji BrawlDaily.','pin','mythic',246,'📌',110,'{}',false,NULL),
      ('pin-12','Przepraszam','Przepraszam — wyjątkowy element kolekcji BrawlDaily.','pin','legendary',246,'📌',111,'{"weekly":5}',false,NULL),
      ('pin-13','Ognisty duch','Ognisty duch — wyjątkowy element kolekcji BrawlDaily.','pin','legendary',288,'📌',112,'{}',false,NULL),
      ('pin-14','Kosmiczny uśmiech','Kosmiczny uśmiech — wyjątkowy element kolekcji BrawlDaily.','pin','limited',288,'📌',113,'{"monthly":5}',false,NULL),
      ('pin-15','Mistrzowski gest','Mistrzowski gest — wyjątkowy element kolekcji BrawlDaily.','pin','common',288,'📌',114,'{}',false,NULL),
      ('pin-16','Bitwa!','Bitwa! — wyjątkowy element kolekcji BrawlDaily.','pin','rare',330,'📌',115,'{}',false,NULL),
      ('pin-17','Ale akcja','Ale akcja — wyjątkowy element kolekcji BrawlDaily.','pin','epic',330,'📌',116,'{"daily":3}',false,NULL),
      ('pin-18','Super drużyna','Super drużyna — wyjątkowy element kolekcji BrawlDaily.','pin','mythic',330,'📌',117,'{}',false,NULL),
      ('pin-19','Złota chwila','Złota chwila — wyjątkowy element kolekcji BrawlDaily.','pin','legendary',372,'📌',118,'{"weekly":5}',false,NULL),
      ('pin-20','Legenda','Legenda — wyjątkowy element kolekcji BrawlDaily.','pin','limited',372,'📌',119,'{}',false,NULL),
      ('spray-04','Czaszka','Czaszka — wyjątkowy element kolekcji BrawlDaily.','spray','rare',216,'🎨',123,'{}',false,NULL),
      ('spray-05','Korona','Korona — wyjątkowy element kolekcji BrawlDaily.','spray','rare',216,'🎨',124,'{"weekly":5}',false,NULL),
      ('spray-06','Gwiezdny ślad','Gwiezdny ślad — wyjątkowy element kolekcji BrawlDaily.','spray','epic',216,'🎨',125,'{}',false,NULL),
      ('spray-07','Boom!','Boom! — wyjątkowy element kolekcji BrawlDaily.','spray','epic',272,'🎨',126,'{"monthly":5}',false,NULL),
      ('spray-08','Uśmiech','Uśmiech — wyjątkowy element kolekcji BrawlDaily.','spray','epic',272,'🎨',127,'{}',false,NULL),
      ('spray-09','Płomień','Płomień — wyjątkowy element kolekcji BrawlDaily.','spray','mythic',272,'🎨',128,'{}',false,NULL),
      ('spray-10','Serce','Serce — wyjątkowy element kolekcji BrawlDaily.','spray','mythic',328,'🎨',129,'{"daily":3}',false,NULL),
      ('spray-11','Diament','Diament — wyjątkowy element kolekcji BrawlDaily.','spray','mythic',328,'🎨',130,'{}',false,NULL),
      ('spray-12','Tęczowy ślad','Tęczowy ślad — wyjątkowy element kolekcji BrawlDaily.','spray','legendary',328,'🎨',131,'{"weekly":5}',false,NULL),
      ('spray-13','Znak mocy','Znak mocy — wyjątkowy element kolekcji BrawlDaily.','spray','legendary',384,'🎨',132,'{}',false,NULL),
      ('spray-14','Arena','Arena — wyjątkowy element kolekcji BrawlDaily.','spray','limited',384,'🎨',133,'{"monthly":5}',false,NULL),
      ('spray-15','Kosmiczna fala','Kosmiczna fala — wyjątkowy element kolekcji BrawlDaily.','spray','common',384,'🎨',134,'{}',false,NULL),
      ('spray-16','Złoty pył','Złoty pył — wyjątkowy element kolekcji BrawlDaily.','spray','rare',440,'🎨',135,'{}',false,NULL),
      ('spray-17','Szybki atak','Szybki atak — wyjątkowy element kolekcji BrawlDaily.','spray','epic',440,'🎨',136,'{"daily":3}',false,NULL),
      ('spray-18','Mistrzowski znak','Mistrzowski znak — wyjątkowy element kolekcji BrawlDaily.','spray','mythic',440,'🎨',137,'{}',false,NULL),
      ('spray-19','Neonowy błysk','Neonowy błysk — wyjątkowy element kolekcji BrawlDaily.','spray','legendary',496,'🎨',138,'{"weekly":5}',false,NULL),
      ('spray-20','Trofeum','Trofeum — wyjątkowy element kolekcji BrawlDaily.','spray','limited',496,'🎨',139,'{}',false,NULL),
      ('profile_icon-04','Niebieski płomień','Niebieski płomień — wyjątkowy element kolekcji BrawlDaily.','profile_icon','rare',243,'🌟',143,'{}',false,NULL),
      ('profile_icon-05','Złota korona','Złota korona — wyjątkowy element kolekcji BrawlDaily.','profile_icon','rare',243,'🌟',144,'{"weekly":5}',false,NULL),
      ('profile_icon-06','Kosmiczny kot','Kosmiczny kot — wyjątkowy element kolekcji BrawlDaily.','profile_icon','epic',243,'🌟',145,'{}',false,NULL),
      ('profile_icon-07','Mroczny księżyc','Mroczny księżyc — wyjątkowy element kolekcji BrawlDaily.','profile_icon','epic',306,'🌟',146,'{"monthly":5}',false,NULL),
      ('profile_icon-08','Kryształ Starr','Kryształ Starr — wyjątkowy element kolekcji BrawlDaily.','profile_icon','epic',306,'🌟',147,'{}',false,NULL),
      ('profile_icon-09','Słoneczny emblemat','Słoneczny emblemat — wyjątkowy element kolekcji BrawlDaily.','profile_icon','mythic',306,'🌟',148,'{}',false,NULL),
      ('profile_icon-10','Mistrz areny','Mistrz areny — wyjątkowy element kolekcji BrawlDaily.','profile_icon','mythic',369,'🌟',149,'{"daily":3}',false,NULL),
      ('profile_icon-11','Szmaragd','Szmaragd — wyjątkowy element kolekcji BrawlDaily.','profile_icon','mythic',369,'🌟',150,'{}',false,NULL),
      ('profile_icon-12','Błyskawica','Błyskawica — wyjątkowy element kolekcji BrawlDaily.','profile_icon','legendary',369,'🌟',151,'{"weekly":5}',false,NULL),
      ('profile_icon-13','Gwiezdny lis','Gwiezdny lis — wyjątkowy element kolekcji BrawlDaily.','profile_icon','legendary',432,'🌟',152,'{}',false,NULL),
      ('profile_icon-14','Diamentowy znak','Diamentowy znak — wyjątkowy element kolekcji BrawlDaily.','profile_icon','limited',432,'🌟',153,'{"monthly":5}',false,NULL),
      ('profile_icon-15','Płomienny duch','Płomienny duch — wyjątkowy element kolekcji BrawlDaily.','profile_icon','common',432,'🌟',154,'{}',false,NULL),
      ('profile_icon-16','Nocny łowca','Nocny łowca — wyjątkowy element kolekcji BrawlDaily.','profile_icon','rare',495,'🌟',155,'{}',false,NULL),
      ('profile_icon-17','Król areny','Król areny — wyjątkowy element kolekcji BrawlDaily.','profile_icon','epic',495,'🌟',156,'{"daily":3}',false,NULL),
      ('profile_icon-18','Złota gwiazda','Złota gwiazda — wyjątkowy element kolekcji BrawlDaily.','profile_icon','mythic',495,'🌟',157,'{}',false,NULL),
      ('profile_icon-19','Kosmiczny wojownik','Kosmiczny wojownik — wyjątkowy element kolekcji BrawlDaily.','profile_icon','legendary',558,'🌟',158,'{"weekly":5}',false,NULL),
      ('profile_icon-20','Legendarna aura','Legendarna aura — wyjątkowy element kolekcji BrawlDaily.','profile_icon','limited',558,'🌟',159,'{}',false,NULL),
      ('title-04','Łowca trofeów','Łowca trofeów — wyjątkowy element kolekcji BrawlDaily.','title','rare',297,'🏷️',163,'{}',false,NULL),
      ('title-05','Niepokonany','Niepokonany — wyjątkowy element kolekcji BrawlDaily.','title','rare',297,'🏷️',164,'{"weekly":5}',false,NULL),
      ('title-06','Mistrz drużyny','Mistrz drużyny — wyjątkowy element kolekcji BrawlDaily.','title','epic',297,'🏷️',165,'{}',false,NULL),
      ('title-07','Błyskawiczny','Błyskawiczny — wyjątkowy element kolekcji BrawlDaily.','title','epic',374,'🏷️',166,'{"monthly":5}',false,NULL),
      ('title-08','Strażnik Starr','Strażnik Starr — wyjątkowy element kolekcji BrawlDaily.','title','epic',374,'🏷️',167,'{}',false,NULL),
      ('title-09','Elitarny gracz','Elitarny gracz — wyjątkowy element kolekcji BrawlDaily.','title','mythic',374,'🏷️',168,'{}',false,NULL),
      ('title-10','Pogromca','Pogromca — wyjątkowy element kolekcji BrawlDaily.','title','mythic',451,'🏷️',169,'{"daily":3}',false,NULL),
      ('title-11','Gwiezdny podróżnik','Gwiezdny podróżnik — wyjątkowy element kolekcji BrawlDaily.','title','mythic',451,'🏷️',170,'{}',false,NULL),
      ('title-12','Cichy zabójca','Cichy zabójca — wyjątkowy element kolekcji BrawlDaily.','title','legendary',451,'🏷️',171,'{"weekly":5}',false,NULL),
      ('title-13','Król zwycięstw','Król zwycięstw — wyjątkowy element kolekcji BrawlDaily.','title','legendary',528,'🏷️',172,'{}',false,NULL),
      ('title-14','Mistrz taktyki','Mistrz taktyki — wyjątkowy element kolekcji BrawlDaily.','title','limited',528,'🏷️',173,'{"monthly":5}',false,NULL),
      ('title-15','Ostatnia nadzieja','Ostatnia nadzieja — wyjątkowy element kolekcji BrawlDaily.','title','common',528,'🏷️',174,'{}',false,NULL),
      ('title-16','Bohater areny','Bohater areny — wyjątkowy element kolekcji BrawlDaily.','title','rare',605,'🏷️',175,'{}',false,NULL),
      ('title-17','Kosmiczna legenda','Kosmiczna legenda — wyjątkowy element kolekcji BrawlDaily.','title','epic',605,'🏷️',176,'{"daily":3}',false,NULL),
      ('title-18','Champion Starr','Champion Starr — wyjątkowy element kolekcji BrawlDaily.','title','mythic',605,'🏷️',177,'{}',false,NULL),
      ('title-19','Arcymistrz','Arcymistrz — wyjątkowy element kolekcji BrawlDaily.','title','legendary',682,'🏷️',178,'{"weekly":5}',false,NULL),
      ('title-20','Wieczny zwycięzca','Wieczny zwycięzca — wyjątkowy element kolekcji BrawlDaily.','title','limited',682,'🏷️',179,'{}',false,NULL),
      ('profile_theme-03','Gwiezdna galaktyka','Gwiezdna galaktyka — wyjątkowy element kolekcji BrawlDaily.','profile_theme','rare',500,'🌌',182,'{"daily":3}',false,NULL),
      ('profile_theme-04','Arena mistrzów','Arena mistrzów — wyjątkowy element kolekcji BrawlDaily.','profile_theme','rare',675,'🌌',183,'{}',false,NULL),
      ('profile_theme-05','Cyber Starr','Cyber Starr — wyjątkowy element kolekcji BrawlDaily.','profile_theme','rare',675,'🌌',184,'{"weekly":5}',false,NULL),
      ('profile_theme-06','Lodowa kraina','Lodowa kraina — wyjątkowy element kolekcji BrawlDaily.','profile_theme','epic',675,'🌌',185,'{}',false,NULL),
      ('profile_theme-07','Wulkaniczny żar','Wulkaniczny żar — wyjątkowy element kolekcji BrawlDaily.','profile_theme','epic',850,'🌌',186,'{"monthly":5}',false,NULL),
      ('profile_theme-08','Nocny klub','Nocny klub — wyjątkowy element kolekcji BrawlDaily.','profile_theme','epic',850,'🌌',187,'{}',false,NULL),
      ('profile_theme-09','Kraina klejnotów','Kraina klejnotów — wyjątkowy element kolekcji BrawlDaily.','profile_theme','mythic',850,'🌌',188,'{}',false,NULL),
      ('profile_theme-10','Kosmiczna burza','Kosmiczna burza — wyjątkowy element kolekcji BrawlDaily.','profile_theme','mythic',1025,'🌌',189,'{"daily":3}',false,NULL),
      ('profile_theme-11','Retro piksele','Retro piksele — wyjątkowy element kolekcji BrawlDaily.','profile_theme','mythic',1025,'🌌',190,'{}',false,NULL),
      ('profile_theme-12','Złota liga','Złota liga — wyjątkowy element kolekcji BrawlDaily.','profile_theme','legendary',1025,'🌌',191,'{"weekly":5}',false,NULL),
      ('profile_theme-13','Mroczna arena','Mroczna arena — wyjątkowy element kolekcji BrawlDaily.','profile_theme','legendary',1200,'🌌',192,'{}',false,NULL),
      ('profile_theme-14','Tropikalna wyspa','Tropikalna wyspa — wyjątkowy element kolekcji BrawlDaily.','profile_theme','limited',1200,'🌌',193,'{"monthly":5}',false,NULL),
      ('profile_theme-15','Strefa energii','Strefa energii — wyjątkowy element kolekcji BrawlDaily.','profile_theme','common',1200,'🌌',194,'{}',false,NULL),
      ('profile_theme-16','Starr Park nocą','Starr Park nocą — wyjątkowy element kolekcji BrawlDaily.','profile_theme','rare',1375,'🌌',195,'{}',false,NULL),
      ('profile_theme-17','Błękitny wymiar','Błękitny wymiar — wyjątkowy element kolekcji BrawlDaily.','profile_theme','epic',1375,'🌌',196,'{"daily":3}',false,NULL),
      ('profile_theme-18','Pustynny sztorm','Pustynny sztorm — wyjątkowy element kolekcji BrawlDaily.','profile_theme','mythic',1375,'🌌',197,'{}',false,NULL),
      ('profile_theme-19','Królewski blask','Królewski blask — wyjątkowy element kolekcji BrawlDaily.','profile_theme','legendary',1550,'🌌',198,'{"weekly":5}',false,NULL),
      ('profile_theme-20','Galaktyczny portal','Galaktyczny portal — wyjątkowy element kolekcji BrawlDaily.','profile_theme','limited',1550,'🌌',199,'{}',false,NULL)
      ON CONFLICT(id) DO NOTHING;
      UPDATE market_items SET active=false WHERE category IN ('profile_frame','badge','effect','collectible');
      INSERT INTO market_collections(id,name,description,item_ids,reward_bc,emoji,reward_item_id) VALUES
        ('starr-starters','Gwiezdny start','Pierwsze kroki w kosmicznym stylu.',ARRAY['pin-happy-brawler','pin-thumbs-up','pin-starr-drop'],180,'🌟',NULL),
        ('arena-style','Styl areny','Zestaw dla graczy z charakterem.',ARRAY['spray-crown','spray-boom','spray-starr','theme-neon'],300,'⚔️',NULL),
        ('champions','Droga mistrza','Kolekcja dla prawdziwych mistrzów.',ARRAY['icon-trophy','icon-skull','icon-starr','title-rookie','title-champion','title-legend'],500,'🏆',NULL)
      ON CONFLICT(id) DO UPDATE SET item_ids=EXCLUDED.item_ids,reward_bc=EXCLUDED.reward_bc,reward_item_id=EXCLUDED.reward_item_id;
      INSERT INTO market_bundles(id,name,description,item_ids,price,emoji) VALUES
        ('starr-pack','Pakiet Gwiezdny','Trzy przedmioty w korzystnej cenie.',ARRAY['pin-starr-drop','pin-happy-brawler'],480,'🌠'),
        ('arena-pack','Pakiet Areny','Kosmetyki dla wojownika areny.',ARRAY['spray-boom','theme-neon'],850,'🎁')
      ON CONFLICT(id) DO UPDATE SET item_ids=EXCLUDED.item_ids,price=EXCLUDED.price;
      INSERT INTO market_bonus_events(id,name,starts_at,ends_at,bonus_config) VALUES
        ('starr-celebration','Święto Starr',now(),now()+interval '14 days','{"event":5}')
      ON CONFLICT(id) DO NOTHING;
    `)
    await pool.query(`INSERT INTO market_items(id,name,description,category,rarity,price,emoji,sort_order,offer_type,bonus_config) VALUES
      ('pin-bd-starlight','Pin: Blask Starr','Limitowany pin dostępny wyłącznie z BrawlDaily Drop i Box.','pin','epic',9999,'🌟',900,'reward_only','{}'),
      ('spray-bd-nebula','Spray: Mgławica','Limitowany spray dostępny wyłącznie z BrawlDaily Drop i Box.','spray','mythic',9999,'🌌',901,'reward_only','{}'),
      ('icon-bd-guardian','Ikona: Strażnik','Limitowana ikona dostępna wyłącznie z BrawlDaily Drop i Box.','profile_icon','epic',9999,'🛡️',902,'reward_only','{}'),
      ('title-bd-dropmaster','Tytuł: Mistrz Dropów','Limitowany tytuł dostępny wyłącznie z BrawlDaily Drop i Box.','title','legendary',9999,'🏅',903,'reward_only','{}'),
      ('theme-bd-cosmic','Tło: Kosmiczny Błysk','Limitowane tło dostępne wyłącznie z BrawlDaily Drop i Box.','profile_theme','legendary',9999,'✨',904,'reward_only','{}')
      ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,rarity=EXCLUDED.rarity,emoji=EXCLUDED.emoji,offer_type='reward_only',active=true`)

    await pool.query(`INSERT INTO market_items(id,name,description,category,rarity,price,emoji,sort_order,offer_type,bonus_config) VALUES
      ('bdx-pin-firefly','Pin: Świetlik','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','pin','rare',9999,'🪲',910,'reward_only','{}'),
      ('bdx-pin-comet','Pin: Kometa','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','pin','epic',9999,'☄️',911,'reward_only','{}'),
      ('bdx-pin-gem','Pin: Kryształ','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','pin','mythic',9999,'💎',912,'reward_only','{}'),
      ('bdx-pin-crown','Pin: Korona Starr','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','pin','legendary',9999,'👑',913,'reward_only','{}'),
      ('bdx-pin-ghost','Pin: Widmo','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','pin','epic',9999,'👻',914,'reward_only','{}'),
      ('bdx-spray-neon','Spray: Neonowy znak','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','spray','rare',9999,'🟣',915,'reward_only','{}'),
      ('bdx-spray-flame','Spray: Płomień','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','spray','epic',9999,'🔥',916,'reward_only','{}'),
      ('bdx-spray-starfall','Spray: Deszcz gwiazd','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','spray','mythic',9999,'🌠',917,'reward_only','{}'),
      ('bdx-icon-fox','Ikona: Lis','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_icon','rare',9999,'🦊',918,'reward_only','{}'),
      ('bdx-icon-dragon','Ikona: Smok','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_icon','epic',9999,'🐉',919,'reward_only','{}'),
      ('bdx-icon-galaxy','Ikona: Galaktyka','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_icon','mythic',9999,'🌌',920,'reward_only','{}'),
      ('bdx-icon-royal','Ikona: Królewska','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_icon','legendary',9999,'💠',921,'reward_only','{}'),
      ('bdx-title-spark','Tytuł: Iskra','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','title','rare',9999,'⚡',922,'reward_only','{}'),
      ('bdx-title-unstoppable','Tytuł: Niepowstrzymany','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','title','epic',9999,'💪',923,'reward_only','{}'),
      ('bdx-title-starrborn','Tytuł: Dziecko Starr','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','title','mythic',9999,'🌟',924,'reward_only','{}'),
      ('bdx-title-legendary','Tytuł: Absolutna legenda','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','title','legendary',9999,'🏆',925,'reward_only','{}'),
      ('bdx-theme-aurora','Tło: Zorza','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_theme','rare',9999,'🌈',926,'reward_only','{}'),
      ('bdx-theme-deep-space','Tło: Głęboki kosmos','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_theme','epic',9999,'🪐',927,'reward_only','{}'),
      ('bdx-theme-voltage','Tło: Wysokie napięcie','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_theme','mythic',9999,'⚡',928,'reward_only','{}'),
      ('bdx-theme-golden','Tło: Złota era','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_theme','legendary',9999,'✨',929,'reward_only','{}'),
      ('bdx-theme-shadow','Tło: Cień areny','Kosmetyk dostępny wyłącznie w nagrodach BrawlDaily.','profile_theme','limited',9999,'🌑',930,'reward_only','{}')
      ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,rarity=EXCLUDED.rarity,emoji=EXCLUDED.emoji,offer_type='reward_only',active=true`)

  })().catch((error) => { ready = null; throw error })
  return ready
}
