'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, Image as ImageIcon, Layers, Link2, Monitor, Move, Plus, Redo2, RotateCcw, Save, Smartphone, Tablet, Trash2, Type, Undo2, X } from 'lucide-react'
import { Card } from './ui-bits'

type BuilderElement = {
  text?: string
  image?: string | null
  href?: string
  hidden?: boolean
  deleted?: boolean
  style?: Record<string,string>
  created?: { type: 'text'|'image'|'button'|'panel'|'shape'; text: string; image: string|null; href: string; x:number; y:number; width:number; height:number }
}
type DocumentModel = { elements: Record<string, BuilderElement> }
type Selected = { id:string; tag:string; text:string; href:string; image:string; hidden:boolean; width:number; height:number; style:Record<string,string>; canEditText:boolean }
const PAGES = [
  ['/','Strona główna'],['/missions','Misje'],['/achievements','Osiągnięcia'],['/rewards','Dropy i Boxy'],['/wallet','BrawlCoins'],['/market','Market'],['/seasons','Karnet sezonowy'],['/inventory','Ekwipunek'],['/rankings','Rankingi'],['/friends','Znajomi'],['/profile/me','Profil'],['/connect','Połączenie konta'],['/analytics','Statystyki'],['/wrapped','Wrapped'],['/brawlers','Zadymiarze'],['/clubs','Kluby'],['/maps','Mapy'],['/favorites','Ulubione'],['/reports','Zgłoszenia'],['/help','Pomoc'],['/settings','Ustawienia'],['/seasons/collection','Kolekcja sezonowa'],
] as const
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-xs font-bold hover:border-primary/60 disabled:opacity-40'
const field = 'mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm'
const initial: DocumentModel = { elements: {} }

export function SiteBuilder() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [page,setPage] = useState('/')
  const [customPath,setCustomPath] = useState('')
  const [doc,setDoc] = useState<DocumentModel>(initial)
  const [selected,setSelected] = useState<Selected|null>(null)
  const [tab,setTab] = useState<'position'|'content'|'appearance'|'actions'|'layers'>('content')
  const [showAdd,setShowAdd] = useState(false)
  const [viewport,setViewport] = useState<'desktop'|'tablet'|'mobile'>('desktop')
  const [zoom,setZoom] = useState(100)
  const [busy,setBusy] = useState(false)
  const [note,setNote] = useState('Wybierz element w podglądzie albo dodaj nowy z biblioteki.')
  const [history,setHistory] = useState<DocumentModel[]>([])
  const [future,setFuture] = useState<DocumentModel[]>([])
  const [crop,setCrop] = useState('cover')
  const widths = {desktop:1100,tablet:768,mobile:390}

  const send = useCallback((message:unknown) => frame.current?.contentWindow?.postMessage(message, location.origin),[])
  const remember = useCallback((next:DocumentModel) => { setHistory(old=>[...old.slice(-39),doc]); setFuture([]); setDoc(next) },[doc])
  const patch = (id:string, value:Partial<BuilderElement>) => {
    const next = {...doc,elements:{...doc.elements,[id]:{...(doc.elements[id]||{}),...value}}}
    remember(next)
    send({type:'bd-editor-preview',id,config:next.elements[id]})
  }
  const applyDocument = useCallback((model:DocumentModel) => {
    const d = frame.current?.contentDocument
    if(!d) return
    for(const [id,item] of Object.entries(model.elements)) {
      if(item.created && !d.querySelector('[data-editor-id="'+id+'"]')) {
        const c=item.created
        const node=d.createElement(c.type==='button'?'a':c.type==='image'?'img':'div')
        node.setAttribute('data-editor-id',id)
        node.setAttribute('data-builder-created','true')
        node.style.cssText='position:absolute;left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;box-sizing:border-box;z-index:10;'
        if(c.type==='text'){node.textContent=c.text;node.style.fontSize='20px';node.style.color='white'}
        if(c.type==='button'){node.textContent=c.text||'Przycisk';node.setAttribute('href',c.href||'#');node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'}
        if(c.type==='panel'){node.textContent=c.text||'Nowy panel';node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'}
        if(c.type==='shape'){node.style.cssText+='border-radius:16px;background:#7c3aed'}
        if(c.type==='image'){node.setAttribute('src',c.image||'');node.setAttribute('alt',c.text||'Nowa grafika');node.style.objectFit='contain'}
        const root=d.querySelector('main')||d.body;if(getComputedStyle(root).position==='static')root.style.position='relative';root.appendChild(node)
      }
      const node=d.querySelector<HTMLElement>('[data-editor-id="'+CSS.escape(id)+'"]')
      if(!node) continue
      if(item.deleted){node.remove();continue}
      if(item.hidden!=null) node.hidden=item.hidden
      if(item.text!=null && node.children.length===0 && !(node instanceof HTMLImageElement)) node.textContent=item.text
      if(item.style) for(const [key,value] of Object.entries(item.style)) { if(key==='color'){node.style.setProperty('color',value,'important');node.querySelectorAll<HTMLElement>('*').forEach(child=>child.style.setProperty('color',value,'important'))} else (node.style as any)[key]=value }
      if(item.image){if(node.tagName==='IMG') (node as HTMLImageElement).src=item.image;else {const image=node.querySelector('img');if(image)image.src=item.image}}
      if(item.href && node.tagName==='A') (node as HTMLAnchorElement).href=item.href
    }
  },[])

  const load = useCallback(async (target:string) => {
    setSelected(null);setHistory([]);setFuture([]);setNote('Wczytywanie strony…')
    try {
      const response=await fetch('/api/site-builder?path='+encodeURIComponent(target),{cache:'no-store'})
      const data=await response.json()
      setDoc(data.document||initial)
      setNote('Strona gotowa do edycji.')
    } catch { setDoc(initial);setNote('Nie udało się wczytać dokumentu strony.') }
  },[])
  useEffect(()=>{void load(page)},[page,load])
  useEffect(()=>{
    const onMessage=(event:MessageEvent)=>{
      if(event.origin!==location.origin)return
      if(event.data?.type==='bd-editor-select'){setSelected(event.data as Selected);setTab('content');setShowAdd(false)}
      if(event.data?.type==='bd-editor-transform'&&selected&&event.data.id===selected.id){
        setDoc(old=>({...old,elements:{...old.elements,[selected.id]:{...(old.elements[selected.id]||{}),style:{...(old.elements[selected.id]?.style||{}),...event.data.style}}}}))
      }
    }
    addEventListener('message',onMessage)
    return()=>removeEventListener('message',onMessage)
  },[selected])
  useEffect(()=>{ if(frame.current?.contentDocument?.readyState==='complete')applyDocument(doc) },[doc,applyDocument])
  const save=async()=>{
    setBusy(true);setNote('Zapisywanie projektu…')
    try {
      const response=await fetch('/api/site-builder',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:page,document:doc})})
      const data=await response.json()
      setNote(response.ok?'Zapisano '+data.count+' elementów na '+page+'.':'Błąd zapisu: '+(data.error||response.status))
    } catch { setNote('Nie udało się zapisać projektu.') }
    finally { setBusy(false) }
  }
  const add=(type:'text'|'image'|'button'|'panel'|'shape')=>{
    const id='builder:'+crypto.randomUUID()
    const c={type,text:type==='text'?'Nowy tekst':type==='button'?'Nowy przycisk':type==='panel'?'Nowy panel':'',image:null,href:'/',x:28+Object.keys(doc.elements).length*12,y:28+Object.keys(doc.elements).length*12,width:type==='shape'?150: type==='image'?240:220,height:type==='text'?54:type==='shape'?120:type==='image'?160:76}
    const next={...doc,elements:{...doc.elements,[id]:{created:c,style:{},hidden:false}}}
    remember(next)
    const d=frame.current?.contentDocument
    if(d){
      const main=d.querySelector('main')||d.body
      if(getComputedStyle(main).position==='static')main.style.position='relative'
      const node=d.createElement(type==='button'?'a':type==='image'?'img':'div')
      node.setAttribute('data-editor-id',id);node.setAttribute('data-builder-created','true')
      node.style.cssText='position:absolute;left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;box-sizing:border-box;z-index:10;'
      if(type==='text'){node.textContent=c.text;node.style.cssText+='font-size:20px;color:white'}
      if(type==='button'){node.textContent=c.text;node.setAttribute('href',c.href);node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'}
      if(type==='panel'){node.textContent=c.text;node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'}
      if(type==='shape')node.style.cssText+='border-radius:16px;background:#7c3aed'
      if(type==='image'){node.setAttribute('alt','Nowa grafika');node.style.objectFit='contain'}
      main.appendChild(node)
      send({type:'bd-editor-select-id',id})
    }
    setSelected({id,tag:type,text:c.text,href:c.href,image:'',hidden:false,width:c.width,height:c.height,style:{},canEditText:type!=='image'})
    setTab('content')
    setShowAdd(false)
  }
  const undo=()=>{if(!history.length)return;setFuture(old=>[...old,doc]);setDoc(history[history.length-1]);setHistory(old=>old.slice(0,-1))}
  const redo=()=>{if(!future.length)return;setHistory(old=>[...old,doc]);setDoc(future[future.length-1]);setFuture(old=>old.slice(0,-1))}
  const selectedConfig=selected?doc.elements[selected.id]||{}:null
  const updateStyle=(key:string,value:string)=>{if(selected)patch(selected.id,{style:{...(selectedConfig?.style||{}),[key]:value}})}
  const upload=(file?:File)=>{
    if(!file||!selected)return
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>18*1024*1024){setNote('Wybierz PNG, JPG, WebP lub GIF do 18 MB.');return}
    const reader=new FileReader()
    reader.onload=()=>{if(typeof reader.result!=='string'||!selected)return
      const current=doc.elements[selected.id]||{}
      if(current.created){const created={...current.created,image:reader.result};remember({...doc,elements:{...doc.elements,[selected.id]:{...current,created}}});const node=frame.current?.contentDocument?.querySelector<HTMLImageElement>('[data-editor-id="'+CSS.escape(selected.id)+'"]');if(node)node.src=reader.result}
      else patch(selected.id,{image:reader.result})
      setNote('Grafika wczytana. Zapisz projekt, aby zachować zmianę.')
    };reader.readAsDataURL(file)
  }
  const deleteSelected=()=>{
    if(!selected)return
    const current=doc.elements[selected.id]
    if(current?.created){const next={...doc,elements:{...doc.elements}};delete next.elements[selected.id];remember(next);frame.current?.contentDocument?.querySelector('[data-editor-id="'+CSS.escape(selected.id)+'"]')?.remove()}
    else patch(selected.id,{deleted:true})
    setSelected(null);setNote('Element usunięty lub ukryty. Zapisz projekt, aby zachować zmianę.')
  }
  const range=(label:string,key:string,min:number,max:number,suffix='')=><label className="block text-xs font-bold text-muted-foreground">{label}<input className="mt-2 w-full accent-[var(--primary)]" type="range" min={min} max={max} value={Math.max(min,Math.min(max,key==='opacity'?(parseFloat(selectedConfig?.style?.[key]||'1')||0)*100:(parseFloat(selectedConfig?.style?.[key]||'0')||0)))} onChange={e=>updateStyle(key,key==='opacity'?String(Number(e.target.value)/100):e.target.value+suffix)}/></label>
  const tabs=[['position',Move,'Pozycja'],['content',Type,'Treść'],['appearance',ImageIcon,'Wygląd'],['actions',Link2,'Akcje'],['layers',Layers,'Warstwy']] as const
  return <div className="flex flex-col gap-3">
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-heading text-xl font-black">Kreator całej witryny</h2><p className="mt-1 text-xs text-muted-foreground">Buduj elementy od zera i edytuj każdą podstronę bez zmieniania istniejącego układu.</p></div><div className="flex gap-2"><button className={button} onClick={undo} disabled={!history.length}><Undo2 size={15}/></button><button className={button} onClick={redo} disabled={!future.length}><Redo2 size={15}/></button><button className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-black text-primary-foreground" onClick={()=>void save()} disabled={busy}><Save size={15}/>{busy?'Zapis…':'Zapisz'}</button></div></div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="text-xs font-bold text-muted-foreground">Edytowana podstrona<select className={field} value={page} onChange={e=>setPage(e.target.value)}>{PAGES.map(([path,label])=><option key={path} value={path}>{label} · {path}</option>)}</select></label><div className="flex items-end gap-1">{[['desktop',Monitor],['tablet',Tablet],['mobile',Smartphone]].map(([v,I]:any)=><button key={v} className={button+(viewport===v?' border-primary text-primary':'')} onClick={()=>setViewport(v)}><I size={15}/></button>)}</div></div>
      <div className="flex gap-2"><input className={field+' min-w-0 flex-1'} aria-label="Własna ścieżka strony" placeholder="/profile/nazwa, /brawlers/id, /missions/id…" value={customPath} onChange={e=>setCustomPath(e.target.value)}/><button className={button} onClick={()=>{const target=customPath.trim().startsWith('/')?customPath.trim():'/'+customPath.trim();if(target.length>1&&target.length<200)setPage(target)}}>Otwórz ścieżkę</button></div>
    </Card>
    <div className="grid min-w-0 gap-3 2xl:grid-cols-[minmax(0,1fr)_350px]">
      <Card className="min-w-0 overflow-hidden">
        <div className="mb-3 flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold"><Eye size={16}/>Podgląd strony</h3><div className="flex items-center gap-2"><button className={button} onClick={()=>setShowAdd(v=>!v)}><Plus size={14}/>{showAdd?'Zamknij dodawanie':'Dodaj element'}</button><span className="text-xs text-muted-foreground">{page} · {zoom}%</span></div></div>
        <div className="overflow-auto rounded-xl border border-border bg-[#08070d] p-2"><div className="mx-auto overflow-hidden bg-background" style={{width:widths[viewport],maxWidth:'100%'}}><iframe key={page} ref={frame} title={'Edytor '+page} src={page+(page.includes('?')?'&':'?')+'bd-editor=1'} onLoad={()=>{applyDocument(doc);setTimeout(()=>applyDocument(doc),250)}} className="block border-0 bg-background" style={{width:widths[viewport],maxWidth:'100%',height:'min(76vh,1000px)',zoom:zoom/100}}/></div></div>
        <div className="mt-3 flex items-center gap-3"><input aria-label="Powiększenie podglądu" type="range" min="50" max="125" step="5" value={zoom} onChange={e=>setZoom(+e.target.value)} className="flex-1"/><span className="w-12 text-right text-xs tabular-nums">{zoom}%</span></div>
        <p role="status" className="mt-3 text-xs text-muted-foreground">{note}</p>
      </Card>
      <div className="flex min-w-0 flex-col gap-3">
        {showAdd&&<Card className="flex flex-col gap-2"><div className="flex items-center justify-between"><h3 className="font-bold">Dodaj nowy element</h3><button className="rounded-lg p-2 hover:bg-secondary" onClick={()=>setShowAdd(false)} aria-label="Zamknij bibliotekę"><X size={15}/></button></div><p className="text-xs text-muted-foreground">Wybierz element, który chcesz utworzyć od zera.</p><div className="grid grid-cols-2 gap-2">{[['text','Tekst',Type],['image','Grafika',ImageIcon],['button','Przycisk',Link2],['panel','Panel',Layers],['shape','Kształt',Plus]].map(([type,label,I]:any)=><button key={type} className={button+' min-h-16 flex-col'} onClick={()=>add(type)}><I size={18}/>{label}</button>)}</div></Card>}
        {selected&&<Card className="flex flex-col gap-3"><div className="flex items-center justify-between gap-2"><div><h3 className="font-bold">Edytuj element</h3><p className="mt-1 break-all text-[10px] text-muted-foreground">{selected.tag.toUpperCase()} · {selected.id}</p></div><button className="rounded-lg p-2 hover:bg-secondary" onClick={()=>setSelected(null)} aria-label="Zamknij edycję"><X size={16}/></button></div><div className="flex flex-wrap gap-2"><button className={button} onClick={deleteSelected}><Trash2 size={14}/>Usuń</button><button className={button} onClick={()=>patch(selected.id,{hidden:!selectedConfig?.hidden})}>{selectedConfig?.hidden?'Pokaż':'Ukryj'}</button></div><div className="grid grid-cols-5 gap-1 rounded-xl border border-border bg-card p-1">{tabs.map(([id,I,label])=><button key={id} onClick={()=>setTab(id)} className={'flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg text-[9px] font-bold '+(tab===id?'bg-primary text-primary-foreground':'text-muted-foreground')}><I size={14}/>{label}</button>)}</div>
        {tab==='position'&&<div className="flex flex-col gap-4"><h4 className="font-bold">Rozmiar i obrót</h4><p className="text-xs text-muted-foreground">Przesuwaj palcem bezpośrednio na podglądzie. Zmień rozmiar i obrót uchwytami na obramowaniu elementu.</p>{range('Obrót','rotate',-180,180,'deg')}{range('Szerokość','width',24,1200,'px')}{range('Wysokość','height',24,1200,'px')}<button className={button} onClick={()=>{patch(selected.id,{style:{...(selectedConfig?.style||{}),translate:'0px 0px',rotate:'0deg',scale:'1'}})}}><RotateCcw size={14}/>Reset transformacji</button></div>}
        {tab==='content'&&selected&&<Card className="flex flex-col gap-3"><h3 className="font-bold">Treść i grafika</h3>{selected.canEditText||selectedConfig?.created?<label className="text-xs font-bold text-muted-foreground">Tekst<textarea className="mt-1 min-h-24 w-full rounded-xl border border-input bg-background p-3 text-sm" value={selectedConfig?.created?.text??selectedConfig?.text??selected.text} onChange={e=>{const value=e.target.value;if(selectedConfig?.created){const created={...selectedConfig.created,text:value};remember({...doc,elements:{...doc.elements,[selected.id]:{...selectedConfig,created}}});const node=frame.current?.contentDocument?.querySelector('[data-editor-id="'+CSS.escape(selected.id)+'"]');if(node)node.textContent=value}else patch(selected.id,{text:value})}}/></label>:<p className="text-xs text-muted-foreground">Wybierz dokładny element tekstowy w podglądzie.</p>}<label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 text-sm font-bold"><ImageIcon size={16}/>Wczytaj / podmień grafikę<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={e=>{upload(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{selected.image&&<img src={selected.image} alt="" className="max-h-28 rounded-lg object-contain"/>}</Card>}
        {tab==='appearance'&&selected&&<Card className="flex flex-col gap-3"><h3 className="font-bold">Wygląd</h3><label className="text-xs font-bold text-muted-foreground">Kolor tekstu<input className={field} type="color" value={selectedConfig?.style?.color||'#ffffff'} onChange={e=>updateStyle('color',e.target.value)}/></label><label className="text-xs font-bold text-muted-foreground">Kolor tła<input className={field} type="color" value={selectedConfig?.style?.backgroundColor||'#171421'} onChange={e=>updateStyle('backgroundColor',e.target.value)}/></label>{range('Zaokrąglenie','borderRadius',0,100,'px')}{range('Przezroczystość','opacity',0,100,'%')}<label className="text-xs font-bold text-muted-foreground">Dopasowanie / kadrowanie<select className={field} value={selectedConfig?.style?.objectFit||crop} onChange={e=>{setCrop(e.target.value);updateStyle('objectFit',e.target.value)}}><option value="contain">Cała grafika</option><option value="cover">Wypełnij i przytnij bez deformacji</option><option value="fill">Rozciągnij</option></select></label><label className="text-xs font-bold text-muted-foreground">Pozycja kadru<select className={field} value={selectedConfig?.style?.objectPosition||'center'} onChange={e=>updateStyle('objectPosition',e.target.value)}><option>center</option><option>top</option><option>bottom</option><option>left</option><option>right</option></select></label><label className="text-xs font-bold text-muted-foreground">Cień<input className={field} value={selectedConfig?.style?.boxShadow||''} placeholder="0 8px 24px #0006" onChange={e=>updateStyle('boxShadow',e.target.value)}/></label></Card>}
        {tab==='actions'&&selected&&<Card className="flex flex-col gap-3"><h3 className="font-bold">Działanie elementu</h3><label className="text-xs font-bold text-muted-foreground">Adres / podstrona docelowa<input className={field} value={selectedConfig?.created?.href??selectedConfig?.href??selected.href} placeholder="/missions lub https://" onChange={e=>{if(selectedConfig?.created){const created={...selectedConfig.created,href:e.target.value};remember({...doc,elements:{...doc.elements,[selected.id]:{...selectedConfig,created}}});const node=frame.current?.contentDocument?.querySelector<HTMLAnchorElement>('[data-editor-id="'+CSS.escape(selected.id)+'"]');if(node)node.href=e.target.value}else {patch(selected.id,{href:e.target.value});const node=frame.current?.contentDocument?.querySelector<HTMLAnchorElement>('[data-editor-id="'+CSS.escape(selected.id)+'"]');if(node)node.href=e.target.value}}}/></label><p className="text-xs text-muted-foreground">Przycisk może otwierać dowolną podstronę witryny lub zewnętrzny adres HTTPS.</p></Card>}
        {tab==='layers'&&<div className="flex flex-col gap-2"><h4 className="font-bold">Warstwy na tej podstronie</h4>{Object.entries(doc.elements).filter(([,item])=>!item.deleted).map(([id,item])=><button key={id} className={button+' justify-start'} onClick={()=>{send({type:'bd-editor-select-id',id});setSelected({id,tag:item.created?.type||'element',text:item.created?.text||item.text||'',href:item.created?.href||item.href||'',image:item.image||'',hidden:!!item.hidden,width:item.created?.width||100,height:item.created?.height||40,style:item.style||{},canEditText:true});setTab('content')}}><Layers size={13}/><span className="truncate">{item.created?.text||item.text||id}</span></button>)}</div>}
        </Card>}
      </div>
    </div>
  </div>
}
