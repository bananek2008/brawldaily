import 'server-only'
import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'

const TZ = 'Europe/Warsaw'
export const PREMIUM_PRICE = 2100
const XP_BY_CATEGORY: Record<string, number> = { daily: 8, weekly: 24, monthly: 55, seasonal: 65, unlimited: 0 }

const freeNames = ['Kredyty startowe','Odznaka: Neonowy zwiadowca','Kredyty areny','Tytuł: Iskra','Kredyty','Ikona: Neon','Kredyty','Odznaka: Łowca sygnałów','Kredyty','Motyw profilu: Puls','Kredyty','Tytuł: Cybernetyczny','Kredyty','Odznaka: Pionier','Kredyty','Ikona: Rdzeń','Kredyty','Motyw profilu: Hologram','Kredyty','Tytuł: Weteran neonów','Kredyty','Odznaka: Gwiezdny tropiciel','Kredyty','Ikona: Przekaźnik','Kredyty','Motyw profilu: Orbita','Kredyty','Tytuł: Strażnik','Kredyty','Odznaka: Mistrz sygnału','Kredyty','Ikona: Supernowa','Kredyty','Tytuł: Legendarny odkrywca','Odznaka: Odkrywca Neonów']
const premiumNames = ['Kredyty premium','Ramka: Neonowy impuls','Kredyty premium','Motyw UI: Cyberpunk','Kredyty premium','Odznaka: Rdzeń energii','Kredyty premium','Tytuł: Neonowy mistrz','Kredyty premium','Motyw profilu: Gwiezdny port','Kredyty premium','Efekt: Smuga plazmy','Kredyty premium','Ramka: Holograficzna','Kredyty premium','Odznaka: Galaktyczny','Kredyty premium','Motyw UI: Supernova','Kredyty premium','Tytuł: Władca orbity','Kredyty premium','Efekt: Puls gwiazdy','Kredyty premium','Ramka: Kosmiczna','Kredyty premium','Odznaka: Nova','Kredyty premium','Motyw profilu: Mgławica','Kredyty premium','Tytuł: Architekt galaktyki','Kredyty premium','Efekt: Rozbłysk','Kredyty premium','Zestaw: Rdzeń Supernowej','Motyw profilu: Rdzeń Supernowej']

function reward(name: string, track: 'free'|'premium', level: number) {
  if (name.startsWith('Kredyty')) return { type:'brawlcoins', name, amount: track==='free' ? 45 + level*5 : 90 + level*8 }
  const type = name.startsWith('Odznaka') ? 'badge' : name.startsWith('Ramka') ? 'avatar_frame' : name.startsWith('Motyw UI') ? 'ui_theme' : name.startsWith('Motyw profilu') ? 'profile_theme' : name.startsWith('Efekt') ? 'visual_effect' : name.startsWith('Ikona') ? 'profile_icon' : name.startsWith('Tytuł') ? 'title' : 'cosmetic_set'
  return { type, name, rarity: level===35 ? 'legendary' : level>=25 ? 'epic' : 'rare', theme:'neon-frontier' }
}

let ready: Promise<void> | null = null
export function ensureSeasonsSchema() {
 if (!ready) ready=(async()=>{
  await pool.query(`
   CREATE TABLE IF NOT EXISTS season_definitions(
    id text PRIMARY KEY, season_number integer NOT NULL UNIQUE, name text NOT NULL, subtitle text NOT NULL DEFAULT '',
    theme text NOT NULL DEFAULT 'neon-frontier', accent text NOT NULL DEFAULT '#8b5cf6', banner_url text,
    starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, published boolean NOT NULL DEFAULT false, paused boolean NOT NULL DEFAULT false,
    premium_price integer NOT NULL DEFAULT 2100 CHECK(premium_price>0), level_count integer NOT NULL DEFAULT 35 CHECK(level_count BETWEEN 1 AND 200), created_at timestamptz NOT NULL DEFAULT now(),
    CHECK(ends_at>starts_at)
   );
   CREATE TABLE IF NOT EXISTS season_levels(
    season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE, level integer NOT NULL CHECK(level BETWEEN 1 AND 35),
    xp_required integer NOT NULL CHECK(xp_required>=0), free_reward jsonb NOT NULL, premium_reward jsonb NOT NULL,
    PRIMARY KEY(season_id,level)
   );
   ALTER TABLE season_definitions ADD COLUMN IF NOT EXISTS level_count integer NOT NULL DEFAULT 35 CHECK(level_count BETWEEN 1 AND 200);
   ALTER TABLE season_definitions ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
   ALTER TABLE season_levels DROP CONSTRAINT IF EXISTS season_levels_level_check;
   CREATE TABLE IF NOT EXISTS season_progress(
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    xp_total integer NOT NULL DEFAULT 0 CHECK(xp_total>=0), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,season_id)
   );
   CREATE TABLE IF NOT EXISTS season_xp_events(
    id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE, source_key text NOT NULL,
    xp integer NOT NULL CHECK(xp>0), source_type text NOT NULL DEFAULT 'other', period_category text, period_key text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,season_id,source_key)
   );
   CREATE TABLE IF NOT EXISTS season_premium_purchases(
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    price_paid integer NOT NULL CHECK(price_paid>0), purchased_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,season_id)
   );
   CREATE TABLE IF NOT EXISTS season_reward_claims(
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    level integer NOT NULL, track text NOT NULL CHECK(track IN ('free','premium')), claimed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(user_id,season_id,level,track)
   );
   CREATE TABLE IF NOT EXISTS season_entitlements(
    id bigserial PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    level integer NOT NULL, track text NOT NULL, reward_type text NOT NULL, reward_name text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,season_id,level,track)
   );
   ALTER TABLE season_xp_events ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'other';
   ALTER TABLE season_xp_events ADD COLUMN IF NOT EXISTS period_category text;
   ALTER TABLE season_xp_events ADD COLUMN IF NOT EXISTS period_key text;
   CREATE INDEX IF NOT EXISTS season_progress_user ON season_progress(user_id,updated_at DESC);
  `)
  const cur=await pool.query(`SELECT date_trunc('month',now() AT TIME ZONE '${TZ}') AS local_start,
    (date_trunc('month',now() AT TIME ZONE '${TZ}')+interval '1 month') AS local_end,
    extract(year from now() AT TIME ZONE '${TZ}')::int AS yr, extract(month from now() AT TIME ZONE '${TZ}')::int AS mo`)
  const x=cur.rows[0], n=(x.yr-2026)*12+x.mo, id=`season-${x.yr}-${String(x.mo).padStart(2,'0')}`
  await pool.query(`INSERT INTO season_definitions(id,season_number,name,subtitle,theme,accent,starts_at,ends_at,published,premium_price)
   VALUES($1,$2,'Neonowa Granica','Przebij się przez granicę gwiezdnego frontu','neon-frontier','#8b5cf6',
   ($3::timestamp AT TIME ZONE '${TZ}'),($4::timestamp AT TIME ZONE '${TZ}'),true,$5) ON CONFLICT(id) DO NOTHING`,
   [id,n,x.local_start,x.local_end,PREMIUM_PRICE])
  let total=0
  for(let level=1;level<=35;level++){
   if(level>1) total+=75+4*(level-2)
   await pool.query(`INSERT INTO season_levels(season_id,level,xp_required,free_reward,premium_reward) VALUES($1,$2,$3,$4::jsonb,$5::jsonb) ON CONFLICT DO NOTHING`,
    [id,level,total,JSON.stringify(reward(freeNames[level-1],'free',level)),JSON.stringify(reward(premiumNames[level-1],'premium',level))])
  }
 })()
 return ready
}

export async function awardSeasonXpInTransaction(client:PoolClient,userId:string,category:string,missionId:string,periodKey:string){
 const base=XP_BY_CATEGORY[category]??0
 if(!base)return 0
 const s=await client.query("SELECT id FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1")
 if(!s.rows[0])return 0
 const seasonId=s.rows[0].id
 const caps:Record<string,number>={daily:50,weekly:140,monthly:300,seasonal:400}
 const cap=caps[category]??0
 const earned=await client.query("SELECT COALESCE(sum(xp),0)::int xp FROM season_xp_events WHERE user_id=$1 AND season_id=$2 AND source_type='mission' AND period_category=$3 AND period_key=$4",[userId,seasonId,category,periodKey])
 const award=Math.max(0,Math.min(base,cap-Number(earned.rows[0].xp)))
 if(!award)return 0
 const ins=await client.query("INSERT INTO season_xp_events(user_id,season_id,source_key,xp,source_type,period_category,period_key) VALUES($1,$2,$3,$4,'mission',$5,$6) ON CONFLICT DO NOTHING RETURNING xp",[userId,seasonId,"mission:"+missionId+":"+periodKey,award,category,periodKey])
 if(ins.rowCount)await client.query("INSERT INTO season_progress(user_id,season_id,xp_total) VALUES($1,$2,$3) ON CONFLICT(user_id,season_id) DO UPDATE SET xp_total=season_progress.xp_total+EXCLUDED.xp_total,updated_at=now()",[userId,seasonId,award])
 return Number(ins.rows[0]?.xp??0)
}

export async function getSeasonForUser(userId:string){
 await ensureSeasonsSchema()
 const s=await pool.query(`SELECT * FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1`)
 if(!s.rows[0]) return null
 const season=s.rows[0]
 const [lv,pr,pm,cl]=await Promise.all([
  pool.query('SELECT level,xp_required,free_reward,premium_reward FROM season_levels WHERE season_id=$1 ORDER BY level',[season.id]),
  pool.query('SELECT xp_total FROM season_progress WHERE user_id=$1 AND season_id=$2',[userId,season.id]),
  pool.query('SELECT 1 FROM season_premium_purchases WHERE user_id=$1 AND season_id=$2',[userId,season.id]),
  pool.query('SELECT level,track FROM season_reward_claims WHERE user_id=$1 AND season_id=$2',[userId,season.id])
 ])
 const xp=Number(pr.rows[0]?.xp_total??0), levels=lv.rows
 let level=1
 for(const l of levels) if(xp>=Number(l.xp_required)) level=Number(l.level)
 const current=levels[level-1],next=levels[level]
 const claimed=new Set(cl.rows.map((r:any)=>`${r.level}:${r.track}`))
 return {season, xp, level, premium:!!pm.rowCount, levels:levels.map((l:any)=>({...l,freeClaimed:claimed.has(`${l.level}:free`),premiumClaimed:claimed.has(`${l.level}:premium`)})), nextXp:next?Number(next.xp_required):null, currentXp:Number(current?.xp_required??0)}
}
