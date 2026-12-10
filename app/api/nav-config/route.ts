import { json } from '@/lib/server/api'
import { getNavConfig, NAV_ITEMS } from '@/lib/server/nav-config'
export const dynamic='force-dynamic'
export async function GET(){
  const saved=await getNavConfig()
  return json({items:NAV_ITEMS.map(item=>({
    href:item.href,
    pl:saved[item.href]?.pl??item.pl,
    en:saved[item.href]?.en??item.en,
    icon:saved[item.href]?.icon??item.icon,
    imageDataUrl:saved[item.href]?.imageDataUrl??null,
    visible:saved[item.href]?.visible??true,
  }))})
}
