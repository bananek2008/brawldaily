'use client'
import useSWR from 'swr'
import {useEffect,useState} from 'react'
import {fetcher} from '@/components/use-api'
export function SeasonThemeSync(){
 const [enabled,setEnabled]=useState(false)
 useEffect(()=>{const id=window.setTimeout(()=>setEnabled(true),1200);return ()=>window.clearTimeout(id)},[])
 const {data}=useSWR(enabled ? '/api/seasons/cosmetics' : null,fetcher,{revalidateOnFocus:true})
 useEffect(()=>{
  const root=document.documentElement
  const theme=data?.items?.find((x:any)=>x.category==='ui_theme'&&x.equipped_slot==='ui_theme'&&x.owned)
  if(!theme?.image_url){root.style.removeProperty('--season-ui-background');root.style.removeProperty('--season-ui-accent');return}
  const safe=String(theme.image_url).replace(/["\\\n\r]/g,'')
  root.style.setProperty('--season-ui-background',`linear-gradient(180deg,rgba(7,13,28,.92),rgba(7,13,28,.96)),url("${safe}")`)
  root.style.setProperty('--season-ui-accent','#9b8cff')
  return ()=>{root.style.removeProperty('--season-ui-background');root.style.removeProperty('--season-ui-accent')}
 },[data])
 return null
}
