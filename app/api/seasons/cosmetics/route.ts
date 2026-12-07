import { pool } from '@/lib/db'
import { json, withUser } from '@/lib/server/api'
import { ensureSeasonFeaturesSchema } from '@/lib/server/seasons-features'

export const GET=withUser(async user=>{
 await ensureSeasonFeaturesSchema()
 const [items,equipped]=await Promise.all([
  pool.query("SELECT DISTINCT ON(c.id) c.id,c.name,c.description,c.category,c.rarity,c.image_url,c.active,c.visible,c.equippable,c.season_id,d.name season_name,e.created_at acquired_at,(SELECT slot FROM season_cosmetic_loadouts l WHERE l.user_id=$1 AND l.cosmetic_id=c.id LIMIT 1) equipped_slot,CASE WHEN e.id IS NULL THEN false ELSE true END owned FROM season_cosmetics c LEFT JOIN season_entitlements e ON e.cosmetic_id=c.id AND e.user_id=$1 LEFT JOIN season_definitions d ON d.id=COALESCE(e.season_id,c.season_id) WHERE c.visible=true OR e.id IS NOT NULL ORDER BY c.id,e.created_at DESC NULLS LAST",[user.id]),
  pool.query("SELECT slot,cosmetic_id FROM season_cosmetic_loadouts WHERE user_id=$1",[user.id])
 ])
 return json({items:items.rows,equipped:Object.fromEntries(equipped.rows.map((x:any)=>[x.slot,x.cosmetic_id]))})
})
export const PATCH=withUser(async(user,req)=>{
 await ensureSeasonFeaturesSchema()
 const b=await req.json().catch(()=>({})),slot=String(b.slot??''),id=b.cosmeticId===null?null:String(b.cosmeticId??'')
 const allowed=['badge','avatar_frame','profile_theme','ui_theme','visual_effect','title','decoration']
 if(!allowed.includes(slot))return json({error:'invalid_slot'},400)
 if(!id){await pool.query("DELETE FROM season_cosmetic_loadouts WHERE user_id=$1 AND slot=$2",[user.id,slot]);return json({ok:true})}
 const c=await pool.query("SELECT id,category FROM season_cosmetics WHERE id=$1 AND active=true AND equippable=true AND EXISTS(SELECT 1 FROM season_entitlements e WHERE e.cosmetic_id=season_cosmetics.id AND e.user_id=$2)",[id,user.id])
 if(!c.rowCount)return json({error:'not_owned'},403)
 if(c.rows[0].category!==slot)return json({error:'wrong_slot'},400)
 await pool.query("INSERT INTO season_cosmetic_loadouts(user_id,slot,cosmetic_id) VALUES($1,$2,$3) ON CONFLICT(user_id,slot) DO UPDATE SET cosmetic_id=EXCLUDED.cosmetic_id,updated_at=now()",[user.id,slot,id])
 return json({ok:true})
})
