import 'server-only'
import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'
import { ensureSeasonsSchema } from '@/lib/server/seasons'

let featureReady:Promise<void>|null=null
export async function ensureSeasonFeaturesSchema(){
 await ensureSeasonsSchema()
 if(!featureReady)featureReady=(async()=>{await pool.query(`
   CREATE TABLE IF NOT EXISTS season_tasks(
    id text PRIMARY KEY, season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    category text NOT NULL CHECK(category IN ('daily','weekly','seasonal','special')),
    title text NOT NULL, description text NOT NULL DEFAULT '', image_url text,
    difficulty text NOT NULL DEFAULT 'normal' CHECK(difficulty IN ('easy','normal','hard','expert')),
    xp_reward integer NOT NULL CHECK(xp_reward BETWEEN 1 AND 160),
    source_type text NOT NULL CHECK(source_type IN ('mission_claims','login_days','daily_bonus','market_purchases','achievement_claims','battle_count','market_visit','inventory_visit')),
    target_count integer NOT NULL CHECK(target_count BETWEEN 1 AND 10000),
    starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
    active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_at>starts_at)
   );
   CREATE TABLE IF NOT EXISTS season_task_claims(
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    task_id text NOT NULL REFERENCES season_tasks(id) ON DELETE CASCADE,
    season_id text NOT NULL REFERENCES season_definitions(id) ON DELETE CASCADE,
    period_key text NOT NULL, xp integer NOT NULL CHECK(xp>=0), claimed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(user_id,task_id,season_id,period_key)
   );
   CREATE TABLE IF NOT EXISTS season_cosmetics(
    id text PRIMARY KEY, season_id text REFERENCES season_definitions(id) ON DELETE SET NULL,
    name text NOT NULL, description text NOT NULL DEFAULT '', category text NOT NULL,
    rarity text NOT NULL DEFAULT 'rare' CHECK(rarity IN ('common','rare','epic','legendary','exclusive')),
    image_url text, active boolean NOT NULL DEFAULT true, visible boolean NOT NULL DEFAULT true,
    equippable boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
   );
   ALTER TABLE season_entitlements ADD COLUMN IF NOT EXISTS cosmetic_id text REFERENCES season_cosmetics(id) ON DELETE SET NULL;
   CREATE TABLE IF NOT EXISTS season_assets(
    id text PRIMARY KEY, name text NOT NULL, data_url text NOT NULL, created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
   );
   CREATE TABLE IF NOT EXISTS season_cosmetic_loadouts(
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    slot text NOT NULL CHECK(slot IN ('badge','avatar_frame','profile_theme','ui_theme','visual_effect','title','decoration')),
    cosmetic_id text NOT NULL REFERENCES season_cosmetics(id) ON DELETE RESTRICT,
    updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,slot)
   );
   CREATE INDEX IF NOT EXISTS season_tasks_period ON season_tasks(season_id,category,active,starts_at,ends_at);
   CREATE INDEX IF NOT EXISTS season_task_claims_user ON season_task_claims(user_id,season_id,claimed_at DESC);
   CREATE INDEX IF NOT EXISTS season_entitlements_user ON season_entitlements(user_id,created_at DESC);
`)})()
 await featureReady
 const active=await pool.query("SELECT id,starts_at,ends_at FROM season_definitions WHERE published=true AND paused=false AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 1")
 if(!active.rows[0])return
 const s=active.rows[0]
 const legacy=['daily-missions','daily-login','daily-bonus','daily-market','daily-inventory','weekly-missions','weekly-active','weekly-battles','season-missions','season-active','season-achievements']
 await pool.query("UPDATE season_tasks SET active=false WHERE season_id=$1 AND id=ANY($2::text[])",[s.id,legacy.map(x=>s.id+'-'+x)])
 const seeds=[
  ['daily-01','daily','Codzienny meldunek','Zaloguj się do BrawlDaily w tym dniu.','login_days',1,8,'easy'],
  ['daily-02','daily','Przejrzyj ekwipunek','Otwórz swój ekwipunek.','inventory_visit',1,8,'easy'],
  ['daily-03','daily','Zajrzyj do Marketu','Sprawdź ofertę Marketu.','market_visit',1,8,'easy'],
  ['daily-04','daily','Łowca misji','Odbierz nagrody za 3 misje.','mission_claims',3,16,'normal'],
  ['daily-05','daily','Aktywność na arenie','Rozegraj 3 bitwy.','battle_count',3,18,'normal'],
  ['daily-06','daily','Zakup na rynku','Dokonaj 1 zakupu w Market.','market_purchases',1,20,'hard'],
  ['daily-07','daily','Mistrz osiągnięć','Odblokuj osiągnięcie.','achievement_claims',1,22,'hard'],
  ['weekly-01','weekly','Powrót na stronę','Zaloguj się w 2 różnych dniach.','login_days',2,12,'easy'],
  ['weekly-02','weekly','Kontrola ekwipunku','Odwiedź ekwipunek w 2 różnych dniach.','inventory_visit',2,12,'easy'],
  ['weekly-03','weekly','Obserwator rynku','Odwiedź Market w 2 różnych dniach.','market_visit',2,12,'easy'],
  ['weekly-04','weekly','Pierwsze wyzwania','Odbierz 5 nagród za misje.','mission_claims',5,15,'easy'],
  ['weekly-05','weekly','Kilka starć','Rozegraj 5 bitew.','battle_count',5,15,'easy'],
  ['weekly-06','weekly','Regularny gracz','Zaloguj się w 3 różnych dniach.','login_days',3,18,'easy'],
  ['weekly-07','weekly','Seria misji','Odbierz nagrody za 12 misji.','mission_claims',12,24,'normal'],
  ['weekly-08','weekly','Aktywna arena','Rozegraj 12 bitew.','battle_count',12,25,'normal'],
  ['weekly-09','weekly','Handel tygodnia','Dokonaj 2 zakupów w Market.','market_purchases',2,25,'normal'],
  ['weekly-10','weekly','Odkrywca osiągnięć','Odblokuj 2 osiągnięcia.','achievement_claims',2,28,'normal'],
  ['weekly-11','weekly','Pięć dni obecności','Zaloguj się w 5 różnych dniach.','login_days',5,30,'normal'],
  ['weekly-12','weekly','Arena bez wytchnienia','Rozegraj 25 bitew.','battle_count',25,38,'hard'],
  ['weekly-13','weekly','Weteran misji','Odbierz nagrody za 25 misji.','mission_claims',25,38,'hard'],
  ['weekly-14','weekly','Łowca okazji','Dokonaj 5 zakupów w Market.','market_purchases',5,42,'expert'],
  ['weekly-15','weekly','Perfekcyjny tydzień','Odblokuj 4 osiągnięcia.','achievement_claims',4,45,'expert'],
  ['seasonal-01','seasonal','Pierwszy krok','Odbierz nagrody za 8 misji w tym sezonie.','mission_claims',8,25,'easy'],
  ['seasonal-02','seasonal','Stały bywalec','Zaloguj się w 7 różnych dniach sezonu.','login_days',7,30,'normal'],
  ['seasonal-03','seasonal','Walka trwa','Rozegraj 20 bitew w sezonie.','battle_count',20,35,'normal'],
  ['seasonal-04','seasonal','Znawca ekwipunku','Odwiedź ekwipunek w 10 różnych dniach.','inventory_visit',10,35,'normal'],
  ['seasonal-05','seasonal','Kupiec sezonu','Dokonaj 5 zakupów w Market.','market_purchases',5,40,'hard'],
  ['seasonal-06','seasonal','Łowca osiągnięć','Odblokuj 4 osiągnięcia.','achievement_claims',4,45,'hard'],
  ['seasonal-07','seasonal','Nieustępliwy wojownik','Rozegraj 50 bitew.','battle_count',50,50,'hard'],
  ['seasonal-08','seasonal','Legenda misji','Odbierz nagrody za 60 misji.','mission_claims',60,55,'expert'],
  ['seasonal-09','seasonal','Mistrz aktywności','Zaloguj się w 20 różnych dniach sezonu.','login_days',20,60,'expert'],
  ['seasonal-10','seasonal','Wielki finał','Rozegraj 100 bitew w tym sezonie.','battle_count',100,70,'expert']
 ] as const
 for(const t of seeds)await pool.query("INSERT INTO season_tasks(id,season_id,category,title,description,difficulty,xp_reward,source_type,target_count,starts_at,ends_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO NOTHING",[s.id+'-'+t[0],s.id,t[1],t[2],t[3],t[7],t[6],t[4],t[5],s.starts_at,s.ends_at])
}

export function taskPeriod(category:string,taskId:string,now=new Date()){
 const pl=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(now)
 if(category==='daily')return pl
 if(category==='weekly'){
  const d=new Date(pl+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7))
  return d.toISOString().slice(0,10)
 }
 return 'season'
}

export async function getTaskProgress(client:PoolClient,userId:string,task:any,periodKey:string){
 const periodic=task.category==='daily'||task.category==='weekly'
 const days=task.category==='daily'?1:7
 const endKey=periodic?(()=>{const d=new Date(periodKey+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)+' 00:00:00'})():task.ends_at
 const start=periodic?periodKey+' 00:00:00':task.starts_at
 const startExpr=periodic?"($2::timestamp AT TIME ZONE 'Europe/Warsaw')":"$2::timestamptz"
 const endExpr=periodic?"($3::timestamp AT TIME ZONE 'Europe/Warsaw')":"$3::timestamptz"
 const effectiveStart='GREATEST('+startExpr+',$4::timestamptz)'
 const effectiveEnd='LEAST('+endExpr+',$5::timestamptz)'
 const args=[userId,start,endKey,task.starts_at,task.ends_at]
 const target=Number(task.target_count)
 let r
 switch(task.source_type){
  case 'mission_claims':
   r=await client.query("SELECT count(*)::int c FROM mission_claims WHERE user_id=$1 AND claimed_at >= "+effectiveStart+" AND claimed_at < "+effectiveEnd,args);break
  case 'login_days':
   r=await client.query("SELECT count(DISTINCT day)::int c FROM activity WHERE user_id=$1 AND kind='login' AND day >= ("+effectiveStart+" AT TIME ZONE 'Europe/Warsaw')::date AND day <= (("+effectiveEnd+" - interval '1 microsecond') AT TIME ZONE 'Europe/Warsaw')::date",args);break
  case 'daily_bonus':
   r=await client.query("SELECT count(*)::int c FROM activity WHERE user_id=$1 AND kind='daily_bonus' AND day >= ("+effectiveStart+" AT TIME ZONE 'Europe/Warsaw')::date AND day < ("+effectiveEnd+" AT TIME ZONE 'Europe/Warsaw')::date",args);break
  case 'market_purchases':
   r=await client.query("SELECT count(*)::int c FROM market_purchases WHERE user_id=$1 AND purchased_at >= "+effectiveStart+" AND purchased_at < "+effectiveEnd,args);break
  case 'achievement_claims':
   r=await client.query("SELECT count(*)::int c FROM user_achievements WHERE user_id=$1 AND unlocked_at >= "+effectiveStart+" AND unlocked_at < "+effectiveEnd,args);break
  case 'market_visit':
   r=await client.query("SELECT count(*)::int c FROM activity WHERE user_id=$1 AND kind='market_visit' AND day >= ("+effectiveStart+" AT TIME ZONE 'Europe/Warsaw')::date AND day <= (("+effectiveEnd+" - interval '1 microsecond') AT TIME ZONE 'Europe/Warsaw')::date",args);break
  case 'inventory_visit':
   r=await client.query("SELECT count(*)::int c FROM activity WHERE user_id=$1 AND kind='inventory_visit' AND day >= ("+effectiveStart+" AT TIME ZONE 'Europe/Warsaw')::date AND day <= (("+effectiveEnd+" - interval '1 microsecond') AT TIME ZONE 'Europe/Warsaw')::date",args);break
  case 'battle_count':
   r=await client.query("SELECT count(*)::int c FROM battles WHERE user_id=$1 AND battle_time >= "+effectiveStart+" AND battle_time < "+effectiveEnd,args);break
  default:return 0
 }
 return Math.min(target,Number(r.rows[0]?.c??0))
}
