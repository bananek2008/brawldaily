import { pool } from '@/lib/db'
import { body, json, withUser } from '@/lib/server/api'
import { ensureMarketSchema, getEquippedBonus, getActiveBonusEvents } from '@/lib/server/market'

type LoadoutInput = Record<string, unknown>
const validIds=(v:unknown,max=5):v is string[]=>Array.isArray(v)&&v.length<=max&&v.every(x=>typeof x==='string'&&x.length<=100)&&new Set(v).size===v.length
const SLOTS = {
  pinIds:{column:'pin_ids',category:'pin',array:true,max:3},
  sprayIds:{column:'spray_ids',category:'spray',array:true,max:3},
  badgeIds:{column:'badge_ids',category:'badge',array:true,max:5},
  collectibleIds:{column:'collectible_ids',category:'collectible',array:true,max:10},
  profileIconId:{column:'profile_icon_id',category:'profile_icon'},
  titleId:{column:'title_id',category:'title'},
  profileFrameId:{column:'profile_frame_id',category:'profile_frame'},
  profileThemeId:{column:'profile_theme_id',category:'profile_theme'},
  effectId:{column:'effect_id',category:'effect'},
} as const

export const GET=withUser(async user=>{
  await ensureMarketSchema()
  const [items,loadout,daily,weekly,monthly,event,activeEvents]=await Promise.all([
    pool.query(`SELECT i.id,i.name,i.description,i.category,i.rarity,i.image_url,i.emoji,i.bonus_config,p.purchased_at,p.grant_type
      FROM market_purchases p JOIN market_items i ON i.id=p.item_id WHERE p.user_id=$1 ORDER BY p.purchased_at DESC`,[user.id]),
    pool.query('SELECT * FROM market_loadouts WHERE user_id=$1',[user.id]),
    getEquippedBonus(user.id,'daily'),getEquippedBonus(user.id,'weekly'),getEquippedBonus(user.id,'monthly'),getEquippedBonus(user.id,'event'),getActiveBonusEvents(),
  ])
  const l=loadout.rows[0]??{}
  return json({items:items.rows,equipped:{
    pinIds:l.pin_ids??[],sprayIds:l.spray_ids??[],badgeIds:l.badge_ids??[],collectibleIds:l.collectible_ids??[],
    profileIconId:l.profile_icon_id??null,titleId:l.title_id??null,profileFrameId:l.profile_frame_id??null,
    profileThemeId:l.profile_theme_id??null,effectId:l.effect_id??null,
  },bonuses:{daily,weekly,monthly,event,cap:{daily:20,weekly:20,monthly:20,event:15}},activeEvents})
})

export const PATCH=withUser(async(user,req)=>{
  await ensureMarketSchema()
  const input=await body<LoadoutInput>(req)
  const current=await pool.query('SELECT * FROM market_loadouts WHERE user_id=$1',[user.id])
  const old=current.rows[0]??{}
  const next:Record<string,string|string[]|null>={}
  const ids:string[]=[]
  for(const [key,slot] of Object.entries(SLOTS)){
    const present=Object.prototype.hasOwnProperty.call(input,key)
    const previous=old[slot.column]??(('array' in slot && slot.array)?[]:null)
    const value=present?input[key]:previous
    if('array' in slot && slot.array){
      if(!validIds(value,slot.max))return json({error:'invalid_'+key},400)
      next[slot.column]=value as string[]
      ids.push(...value as string[])
    }else{
      if(value!==null&&value!==''&&(typeof value!=='string'||value.length>100))return json({error:'invalid_'+key},400)
      next[slot.column]=(value||null) as string|null
      if(value)ids.push(value as string)
    }
  }
  if(ids.length){
    const owned=await pool.query('SELECT i.id,i.category FROM market_purchases p JOIN market_items i ON i.id=p.item_id WHERE p.user_id=$1 AND i.id=ANY($2::text[])',[user.id,ids])
    if(owned.rowCount!==ids.length)return json({error:'not_owned'},403)
    const categories=new Map(owned.rows.map(x=>[x.id,x.category]))
    for(const [key,slot] of Object.entries(SLOTS)){
      const value=next[slot.column]
      const values=Array.isArray(value)?value:value?[value]:[]
      if(values.some(id=>categories.get(id as string)!==slot.category))return json({error:'wrong_category'},400)
    }
  }
  await pool.query(`INSERT INTO market_loadouts(user_id,pin_ids,spray_ids,badge_ids,collectible_ids,profile_icon_id,title_id,profile_frame_id,profile_theme_id,effect_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT(user_id) DO UPDATE SET pin_ids=EXCLUDED.pin_ids,spray_ids=EXCLUDED.spray_ids,badge_ids=EXCLUDED.badge_ids,
    collectible_ids=EXCLUDED.collectible_ids,profile_icon_id=EXCLUDED.profile_icon_id,title_id=EXCLUDED.title_id,
    profile_frame_id=EXCLUDED.profile_frame_id,profile_theme_id=EXCLUDED.profile_theme_id,effect_id=EXCLUDED.effect_id,updated_at=now()`,
    [user.id,next.pin_ids,next.spray_ids,next.badge_ids,next.collectible_ids,next.profile_icon_id,next.title_id,next.profile_frame_id,next.profile_theme_id,next.effect_id])
  return json({ok:true})
})
