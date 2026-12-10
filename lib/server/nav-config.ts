import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null
export const NAV_ITEMS = [
  { href:'/', pl:'Start', en:'Home', icon:'Home' },
  { href:'/missions', pl:'Misje', en:'Missions', icon:'Target' },
  { href:'/achievements', pl:'Osiągnięcia', en:'Achievements', icon:'Sparkles' },
  { href:'/rewards', pl:'Dropy i Boxy', en:'Drops & Boxes', icon:'Gift' },
  { href:'/wallet', pl:'BrawlCoins', en:'BrawlCoins', icon:'Coins' },
  { href:'/market', pl:'Market', en:'Market', icon:'ShoppingBag' },
  { href:'/seasons', pl:'Karnet sezonowy', en:'Season Pass', icon:'Ticket' },
  { href:'/inventory', pl:'Ekwipunek', en:'Inventory', icon:'Backpack' },
  { href:'/rankings', pl:'Rankingi', en:'Rankings', icon:'Trophy' },
  { href:'/friends', pl:'Znajomi', en:'Friends', icon:'Users' },
  { href:'/profile/me', pl:'Profil', en:'Profile', icon:'User' },
  { href:'/connect', pl:'Połącz konto', en:'Connect account', icon:'Link2' },
  { href:'/analytics', pl:'Statystyki', en:'Stats', icon:'ChartColumn' },
  { href:'/wrapped', pl:'Wrapped', en:'Wrapped', icon:'Sparkles' },
  { href:'/brawlers', pl:'Zadymiarze', en:'Brawlers', icon:'Layers' },
  { href:'/clubs', pl:'Kluby', en:'Clubs', icon:'Users' },
  { href:'/maps', pl:'Mapy', en:'Maps', icon:'CalendarDays' },
  { href:'/favorites', pl:'Ulubione', en:'Favorites', icon:'Heart' },
  { href:'/reports', pl:'Zgłoszenia', en:'Reports', icon:'Archive' },
  { href:'/help', pl:'Pomoc', en:'Help', icon:'Search' },
  { href:'/settings', pl:'Ustawienia', en:'Settings', icon:'Settings' },
] as const
export const NAV_ICONS = ['Home','Target','Sparkles','Coins','ShoppingBag','Ticket','Backpack','Trophy','Users','User','Link2','ChartColumn','Layers','CalendarDays','Search','Shuffle','Heart','Archive','Settings','Gift','Star','Zap','Shield','Gamepad2','Crown','CalendarCheck','BarChart3','Compass','Globe','Wrench']
export type NavConfigEntry = { pl:string; en:string; icon:string; imageDataUrl:string|null; visible:boolean }
export async function ensureNavSchema() {
  if (!ready) ready = (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS nav_item_config (
      href text PRIMARY KEY,
      label_pl text NOT NULL,
      label_en text NOT NULL,
      icon text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`)
    await pool.query('ALTER TABLE nav_item_config ADD COLUMN IF NOT EXISTS image_data_url text')
    await pool.query('ALTER TABLE nav_item_config ADD COLUMN IF NOT EXISTS visible boolean NOT NULL DEFAULT true')
  })()
  return ready
}
export async function getNavConfig(): Promise<Record<string, NavConfigEntry>> {
  await ensureNavSchema()
  const result=await pool.query('SELECT href,label_pl,label_en,icon,image_data_url,visible FROM nav_item_config')
  return Object.fromEntries(result.rows.map(r=>[r.href,{
    pl:r.label_pl,en:r.label_en,icon:r.icon,
    imageDataUrl:r.image_data_url??null,visible:r.visible!==false
  }])) as Record<string, NavConfigEntry>
}
