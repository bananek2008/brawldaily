'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

type BuilderElement = {
  text?: string
  countdownEnd?: string
  countdown?: boolean
  image?: string | null
  href?: string
  hidden?: boolean
  deleted?: boolean
  style?: Record<string,string>
  created?: { type:'text'|'image'|'button'|'panel'|'shape'; text:string; image:string|null; href:string; x:number; y:number; width:number; height:number }
}
type DocumentModel = { elements:Record<string,BuilderElement> }
type Selected = { id:string; tag:string; text:string; href:string; image:string; hidden:boolean; width:number; height:number; style:Record<string,string>; canEditText:boolean; countdown?:boolean; ancestors?:{id:string;tag:string}[] }
type Tool = 'content'|'appearance'|'image'|'size'|'action'
const initial:DocumentModel={elements:{}}
const field='mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#171923] px-3 text-sm text-white outline-none focus:border-cyan-400'
const button='flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-[#191c28]/95 text-xl shadow-lg transition hover:border-cyan-300/70 hover:bg-[#292e40] disabled:opacity-40'
const toolbarButton='flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#191c28]/95 text-lg shadow-lg transition hover:border-cyan-300/70 disabled:opacity-40'

export function SiteBuilder({onExit}:{onExit?:()=>void}){
  const frame=useRef<HTMLIFrameElement>(null)
  const dragRef=useRef<{kind:'panel'|'toolbar'|'tool';key?:string;startX:number;startY:number;left:number;top:number;width?:number;height?:number}|null>(null)
  const tapTrackerRef=useRef<Record<string,number>>({})
  const [isEditorOpen,setIsEditorOpen]=useState(false)
  const [page,setPage]=useState('/')
  const [doc,setDoc]=useState<DocumentModel>(initial)
  const [frameVersion,setFrameVersion]=useState(0)
  const [savedDoc,setSavedDoc]=useState<DocumentModel>(initial)
  const [selected,setSelected]=useState<Selected|null>(null)
  const [activeTool,setActiveTool]=useState<Tool|null>(null)
  const [showAdd,setShowAdd]=useState(false)
  const [busy,setBusy]=useState(false)
  const [note,setNote]=useState('Dwuklik zaznacza element. 🔑 uruchamia jego normalną funkcję. Dwuklik zaznaczonego elementu odznacza go.')
  const [history,setHistory]=useState<DocumentModel[]>([])
  const [future,setFuture]=useState<DocumentModel[]>([])
  const [panelPosition,setPanelPosition]=useState<{x:number;y:number}|null>(null)
  const [toolbarPosition,setToolbarPosition]=useState<{x:number;y:number}|null>(null)
  const [panelMovable,setPanelMovable]=useState(false)
  const [toolbarMovable,setToolbarMovable]=useState(false)
  const [movingTool,setMovingTool]=useState<string|null>(null)
  const [toolPositions,setToolPositions]=useState<Record<string,{x:number;y:number}>>({})
  const [crop,setCrop]=useState('cover')

  const send=useCallback((message:unknown)=>frame.current?.contentWindow?.postMessage(message,location.origin),[])
  const remember=useCallback((next:DocumentModel)=>{setHistory(old=>[...old.slice(-79),doc]);setFuture([]);setDoc(next)},[doc])
  const applyDocument=useCallback((model:DocumentModel)=>{
    const d=frame.current?.contentDocument
    if(!d)return
    for(const [id,item] of Object.entries(model.elements)){
      if(item.created&&!d.querySelector('[data-editor-id="'+CSS.escape(id)+'"]')){
        const c=item.created
        const node=d.createElement(c.type==='button'?'a':c.type==='image'?'img':'div')
        node.dataset.editorId=id;node.dataset.builderCreated='true'
        node.style.cssText='position:absolute;left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;box-sizing:border-box;z-index:10;'
        if(c.type==='text'){node.textContent=c.text;node.style.fontSize='20px'}
        if(c.type==='button'){node.textContent=c.text||'Przycisk';node.setAttribute('href',c.href||'#');node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'}
        if(c.type==='panel'){node.textContent=c.text||'Nowy panel';node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'}
        if(c.type==='shape')node.style.cssText+='border-radius:16px;background:#7c3aed'
        if(c.type==='image'){node.setAttribute('src',c.image||'');node.setAttribute('alt',c.text||'Nowa grafika');node.style.objectFit='contain'}
        const root=d.querySelector('main')||d.body
        if(getComputedStyle(root).position==='static')root.style.position='relative'
        root.appendChild(node)
      }
      const node=d.querySelector<HTMLElement>('[data-editor-id="'+CSS.escape(id)+'"]')
      if(!node)continue
      if(item.deleted){node.remove();continue}
      if(item.countdown===true)node.dataset.editorCountdown='true';else if(item.countdown===false&&node.dataset.builderCreated==='true')delete node.dataset.editorCountdown
      if(item.countdownEnd)node.dataset.editorCountdownEnd=item.countdownEnd
      if(item.hidden!=null)node.hidden=item.hidden
      if(item.text!=null&&node.tagName!=='IMG'){
        const texts=Array.from(node.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE)
        if(texts.length){texts[0].textContent=item.text;texts.slice(1).forEach(n=>n.textContent='')}
        else if(node.children.length===0)node.textContent=item.text
      }
      if(item.style)for(const [key,value] of Object.entries(item.style))node.style.setProperty(key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),value,'important')
      if(item.image){if(node instanceof HTMLImageElement)node.src=item.image;else{const image=node.querySelector('img');if(image)image.src=item.image;else node.style.backgroundImage='url("'+item.image+'")'}}
      if(item.href&&node instanceof HTMLAnchorElement)node.href=item.href
    }
  },[])
  const load=useCallback(async(target:string)=>{
    setSelected(null);setActiveTool(null);setHistory([]);setFuture([]);setNote('Wczytywanie strony…')
    try{
      const response=await fetch('/api/site-builder?path='+encodeURIComponent(target),{cache:'no-store'})
      const data=await response.json()
      const next=data.document||initial
      setDoc(next);setSavedDoc(next);setNote('Strona gotowa. Zmiany zapisują się dopiero po naciśnięciu 💾.')
    }catch{setDoc(initial);setSavedDoc(initial);setNote('Nie udało się wczytać dokumentu strony.')}
  },[])
  useEffect(()=>{void load(page)},[page,load])
  useEffect(()=>{
    const onMessage=(event:MessageEvent)=>{
      if(event.origin!==location.origin)return
      if(event.data?.type==='bd-editor-route'&&typeof event.data.path==='string'&&event.data.path.startsWith('/')&&event.data.path!==page){setPage(event.data.path)}
      if(event.data?.type==='bd-editor-navigate'&&typeof event.data.href==='string'){try{const destination=new URL(event.data.href,location.origin);if(destination.origin===location.origin){if(JSON.stringify(doc)!==JSON.stringify(savedDoc)&&!confirm('Masz niezapisane zmiany. Odrzucić je i przejść do kolejnej zakładki?'))return;send({type:'bd-editor-go',href:destination.pathname+destination.search+destination.hash})}}catch{setNote('Nieprawidłowy adres docelowy.')}}
      if(event.data?.type==='bd-editor-select'){setSelected(event.data as Selected);setActiveTool('content');setShowAdd(false)}
      if(event.data?.type==='bd-editor-clear'){setSelected(null);setActiveTool(null)}
      if(event.data?.type==='bd-editor-open-admin'){onExit?.()}
      if(event.data?.type==='bd-editor-transform'&&selected&&event.data.id===selected.id){
        setHistory(old=>[...old.slice(-79),doc]);setFuture([])
        setDoc(old=>({...old,elements:{...old.elements,[selected.id]:{...(old.elements[selected.id]||{}),style:{...(old.elements[selected.id]?.style||{}),...event.data.style}}}}))
      }
    }
    addEventListener('message',onMessage)
    return()=>removeEventListener('message',onMessage)
  },[selected,doc,savedDoc,send])
  useEffect(()=>{if(frame.current?.contentDocument?.readyState==='complete')applyDocument(doc)},[doc,applyDocument])
  const save=async()=>{
    setBusy(true);setNote('Zapisywanie…')
    try{
      const response=await fetch('/api/site-builder',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:page,document:doc})})
      const data=await response.json()
      if(response.ok){setSavedDoc(doc);setHistory([]);setFuture([]);setNote('Zapisano '+data.count+' zmian na '+page+'.')}
      else setNote('Nie udało się zapisać: '+(data.error||response.status))
    }catch{setNote('Błąd połączenia podczas zapisywania.')}
    finally{setBusy(false)}
  }
  const add=(type:'text'|'image'|'button'|'panel'|'shape')=>{
    const id='builder:'+crypto.randomUUID()
    const c={type,text:type==='text'?'Nowy tekst':type==='button'?'Nowy przycisk':type==='panel'?'Nowy panel':'',image:null,href:'/',x:32+Object.keys(doc.elements).length*12,y:32+Object.keys(doc.elements).length*12,width:type==='shape'?150:type==='image'?240:220,height:type==='text'?54:type==='shape'?120:type==='image'?160:76}
    const next={...doc,elements:{...doc.elements,[id]:{created:c,style:{},hidden:false}}}
    remember(next)
    const d=frame.current?.contentDocument
    if(d){
      const root=d.querySelector('main')||d.body
      if(getComputedStyle(root).position==='static')root.style.position='relative'
      const node=d.createElement(type==='button'?'a':type==='image'?'img':'div')
      node.dataset.editorId=id;node.dataset.builderCreated='true'
      node.style.cssText='position:absolute;left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;box-sizing:border-box;z-index:10;'
      if(type==='text'){node.textContent=c.text;node.style.fontSize='20px'}
      if(type==='button'){node.textContent=c.text;node.setAttribute('href',c.href);node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'}
      if(type==='panel'){node.textContent=c.text;node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'}
      if(type==='shape')node.style.cssText+='border-radius:16px;background:#7c3aed'
      if(type==='image'&&node instanceof HTMLImageElement)node.alt='Nowa grafika'
      root.appendChild(node);send({type:'bd-editor-select-id',id})
    }
    setSelected({id,tag:type,text:c.text,href:c.href,image:'',hidden:false,width:c.width,height:c.height,style:{},canEditText:type!=='image'})
    setActiveTool('content');setShowAdd(false)
  }
  const undo=()=>{if(!history.length)return;setFuture(old=>[...old,doc]);setDoc(history[history.length-1]);setHistory(old=>old.slice(0,-1));setFrameVersion(v=>v+1);setNote('Cofnięto ostatnią zmianę.')}
  const redo=()=>{if(!future.length)return;setHistory(old=>[...old,doc]);setDoc(future[future.length-1]);setFuture(old=>old.slice(0,-1));setFrameVersion(v=>v+1);setNote('Przywrócono cofniętą zmianę.')}
  const resetUnsaved=()=>{if(!confirm('Odrzucić wszystkie niezapisane zmiany i wrócić do ostatniej zapisanej wersji tej strony?'))return;setDoc(savedDoc);setHistory([]);setFuture([]);setSelected(null);setActiveTool(null);setFrameVersion(v=>v+1);setNote('Przywrócono ostatnią zapisaną wersję.')}
  const resetEditorLayout=()=>{setPanelPosition(null);setToolbarPosition(null);setToolPositions({});setPanelMovable(false);setToolbarMovable(false);setMovingTool(null)}
  const selectedConfig=selected?doc.elements[selected.id]||{}:null
  const beginEdit=()=>{setHistory(old=>[...old.slice(-79),doc]);setFuture([])}
  const patch=(id:string,value:Partial<BuilderElement>)=>{
    const next={...doc,elements:{...doc.elements,[id]:{...(doc.elements[id]||{}),...value}}}
    remember(next);send({type:'bd-editor-preview',id,config:next.elements[id]})
  }
  const patchLive=(id:string,value:Partial<BuilderElement>)=>{
    const next={...doc,elements:{...doc.elements,[id]:{...(doc.elements[id]||{}),...value}}}
    setDoc(next);send({type:'bd-editor-preview',id,config:next.elements[id]})
  }
  const updateStyleLive=(key:string,value:string)=>{if(selected){const style={...(selectedConfig?.style||{}),[key]:value};if(key==='width')Object.assign(style,{maxWidth:'none',minWidth:'0',boxSizing:'border-box'});if(key==='height')Object.assign(style,{maxHeight:'none',minHeight:'0',boxSizing:'border-box'});if(key==='borderWidth'&&Number.parseFloat(value)>0)style.borderStyle='solid';patchLive(selected.id,{style})}}
  const upload=(file?:File)=>{
    if(!file||!selected)return
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>2.5*1024*1024){setNote('Wybierz PNG, JPG, WebP lub GIF do 2,5 MB, aby zmieścić się w limicie zapisu.');return}
    const reader=new FileReader()
    reader.onload=()=>{if(typeof reader.result!=='string')return;patch(selected.id,{image:reader.result});setNote('Grafika podmieniona. Zapisz 💾, aby zachować zmianę.')}
    reader.readAsDataURL(file)
  }
  const deleteSelected=()=>{if(!selected)return;patch(selected.id,{deleted:true});setSelected(null);setActiveTool(null);setNote('Element usunięty. Możesz cofnąć ↶ albo zapisać 💾.')}
  const changeText=(value:string)=>{
    if(!selected)return
    if(selectedConfig?.created){const created={...selectedConfig.created,text:value};patchLive(selected.id,{created,text:value})}
    else patchLive(selected.id,{text:value})
  }
  const changeHref=(value:string)=>{
    if(!selected)return
    if(selectedConfig?.created)patchLive(selected.id,{created:{...selectedConfig.created,href:value},href:value})
    else patchLive(selected.id,{href:value})
  }
  const range=(label:string,key:string,min:number,max:number,suffix='')=><label className="block text-xs font-bold text-white/75">{label}<input className="mt-2 w-full accent-cyan-300" type="range" min={min} max={max} value={Math.max(min,Math.min(max,key==='opacity'?(parseFloat(selectedConfig?.style?.[key]||selected?.style?.[key]||'1')||0)*100:(parseFloat(selectedConfig?.style?.[key]||selected?.style?.[key]||'0')||0)))} onPointerDown={beginEdit} onKeyDown={beginEdit} onChange={e=>updateStyleLive(key,key==='opacity'?String(Number(e.target.value)/100):e.target.value+suffix)}/></label>
  const startPanelDrag=(e:ReactPointerEvent<HTMLDivElement>)=>{
    if(!panelMovable)return
    const r=e.currentTarget.parentElement?.getBoundingClientRect()
    if(!r)return
    dragRef.current={kind:'panel',startX:e.clientX,startY:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const movePanel=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const d=dragRef.current;if(!d)return
    setPanelPosition({x:Math.max(4,Math.min(innerWidth-(d.width||120),d.left+e.clientX-d.startX)),y:Math.max(4,Math.min(innerHeight-(d.height||80),d.top+e.clientY-d.startY))})
  }
  const stopMove=()=>{dragRef.current=null}
  const registerDoubleTap=(key:string)=>{const now=Date.now();const previous=tapTrackerRef.current[key]||0;tapTrackerRef.current[key]=now;return previous>0&&now-previous<500}
  const tools:[string,string,Tool][]=[['✏️','Treść','content'],['🎨','Wygląd','appearance'],['🖼️','Grafika','image'],['📏','Rozmiar','size'],['⚙️','Akcja','action']]
  const toolButton=(emoji:string,key:string,tool:Tool)=>{
    const pos=toolPositions[key]
    return <button key={key} type="button" title={key} aria-label={key} onClick={()=>{if(registerDoubleTap('tool:'+key)){setMovingTool(old=>old===key?null:key);return}setActiveTool(activeTool===tool?null:tool)}} onPointerDown={e=>{if(movingTool!==key)return;const r=e.currentTarget.getBoundingClientRect();dragRef.current={kind:'tool',key,startX:e.clientX,startY:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=dragRef.current;if(d?.kind==='tool'&&d.key===key)setToolPositions(old=>({...old,[key]:{x:Math.max(0,Math.min(innerWidth-(d.width||44),d.left+e.clientX-d.startX)),y:Math.max(0,Math.min(innerHeight-(d.height||44),d.top+e.clientY-d.startY))}}))}} onPointerUp={stopMove} onPointerCancel={stopMove} className={button+(activeTool===tool?' border-cyan-300 bg-cyan-950':'')+(movingTool===key?' ring-2 ring-amber-300':'')} style={pos?{position:'fixed',left:pos.x,top:pos.y,zIndex:10004}:undefined}>{emoji}</button>
  }
  if(!isEditorOpen)return <div className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-7"><div className="text-center"><div className="text-4xl">🧰</div><h2 className="mt-2 text-xl font-black">Edytor strony BrawlDaily</h2><p className="mt-2 text-sm text-muted-foreground">Najpierw poznaj skróty. Edytor uruchomisz dopiero przyciskiem poniżej.</p></div><div className="grid gap-3 sm:grid-cols-2">{[['🖱️','Zaznaczanie','Kliknij element dwa razy. Zaznaczony element można edytować. Ponowny dwuklik odznacza go.'],['🔑','Uruchom funkcję','Zaznacz element, a potem użyj 🔑. Otworzy link, menu lub inną przypisaną funkcję.'],['✏️','Treść','Zmień tekst zaznaczonego elementu.'],['🎨','Wygląd','Kolor tekstu i tła, obramowanie, grubość, wyrównanie, cień i przezroczystość.'],['🖼️','Grafika','Podmień obraz, ustaw kadrowanie i pozycję grafiki.'],['📏','Rozmiar','Zmieniaj wymiary, obrót i położenie uchwytami zaznaczenia.'],['⚙️','Akcja','Ustaw adres docelowy dla linku lub przycisku.'],['↶ / ↷','Historia','Cofnij lub ponów zmianę. 💾 zapisuje, ⟲ odrzuca niezapisane zmiany.'],['⏳','Odliczanie','Dodaj tekst, zaznacz go, włącz „Ten tekst ma być odliczaniem” i ustaw datę oraz godzinę końcową.'],['➕','Dodawanie','Dodawaj wyłącznie tekst albo grafikę; dalsze funkcje ustawisz po zaznaczeniu elementu.'],['🚪','Wyjście','Zamknij edytor. Układ narzędzi możesz zresetować poza edytorem.']].map(([emoji,title,desc])=><div key={title} className="flex gap-3 rounded-2xl border border-border bg-secondary/40 p-3"><span className="text-2xl">{emoji}</span><div><div className="text-sm font-extrabold">{title}</div><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{desc}</p></div></div>)}</div><div className="flex flex-wrap justify-center gap-2"><button className="rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-bold" onClick={resetEditorLayout}>🧭 Przywróć układ narzędzi</button><button className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground" onClick={()=>setIsEditorOpen(true)}>🚀 Wejdź do edytora</button></div></div>
  return <div className="fixed inset-0 z-[9999] overflow-hidden bg-[#080a12] text-white" style={{height:'100dvh',width:'100vw',overscrollBehavior:'none'}}>
    <iframe key={frameVersion} ref={frame} title={'Edytor BrawlDaily '+page} src={page+(page.includes('?')?'&':'?')+'bd-editor=1'} onLoad={()=>{applyDocument(doc);requestAnimationFrame(()=>applyDocument(doc))}} className="absolute inset-0 h-full w-full border-0 bg-white" style={{height:'100dvh',width:'100vw',overflow:'auto'}}/>
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[10001] flex justify-center p-2">
      <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl border border-white/15 bg-[#10131deF] p-1.5 shadow-2xl backdrop-blur-xl" style={toolbarPosition?{position:'fixed',left:toolbarPosition.x,top:toolbarPosition.y}:undefined} onDoubleClick={()=>setToolbarMovable(true)} onPointerDown={e=>{if(!toolbarMovable)return;const r=e.currentTarget.getBoundingClientRect();dragRef.current={kind:'toolbar',startX:e.clientX,startY:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=dragRef.current;if(d?.kind==='toolbar')setToolbarPosition({x:Math.max(0,Math.min(innerWidth-(d.width||360),d.left+e.clientX-d.startX)),y:Math.max(0,Math.min(innerHeight-(d.height||50),d.top+e.clientY-d.startY))})}} onPointerUp={stopMove}>
        <button className={toolbarButton} title="Cofnij" aria-label="Cofnij" disabled={!history.length} onClick={undo}>↩️</button>
        <button className={toolbarButton} title="Ponów" aria-label="Ponów" disabled={!future.length} onClick={redo}>↪️</button>
        <button className={toolbarButton} title="Odrzuć niezapisane zmiany" aria-label="Odrzuć niezapisane zmiany" onClick={resetUnsaved}>🗑️</button>
        <span className="max-w-[20vw] truncate px-1 text-[10px] font-bold text-white/65">{page}</span>
        <button className={toolbarButton} title="Dodaj element" aria-label="Dodaj element" onClick={()=>setShowAdd(v=>!v)}>➕</button>
        <button className={toolbarButton} title="Zapisz" aria-label="Zapisz" disabled={busy} onClick={()=>void save()}>{busy?'⏳':'💾'}</button>
        <button className={toolbarButton} title="Zamknij edytor" aria-label="Zamknij edytor" onClick={()=>setIsEditorOpen(false)}>🚪</button>
      </div>
    </div>
    {showAdd&&<div className="absolute right-3 top-20 z-[10003] grid w-44 grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-[#10131df2] p-3 shadow-2xl backdrop-blur-xl">{[['📝','text'],['🖼️','image']].map(([emoji,type])=><button key={type} title={type==='text'?'Dodaj tekst':'Dodaj grafikę'} className="flex h-14 flex-col items-center justify-center rounded-xl border border-white/10 bg-white/5 text-2xl" onClick={()=>add(type as 'text'|'image')}>{emoji}</button>)}</div>}
    {selected&&<div className="absolute z-[10002] w-[min(430px,calc(100vw-20px))] rounded-2xl border border-white/15 bg-[#10131df5] p-3 shadow-2xl backdrop-blur-xl" style={panelPosition?{left:panelPosition.x,top:panelPosition.y,maxHeight:'min(70dvh,620px)',overflowY:'auto',touchAction:'pan-y'}:{right:10,bottom:78,maxHeight:'min(70dvh,620px)',overflowY:'auto',touchAction:'pan-y'}}>
      <div className="mb-3 flex cursor-move items-center justify-between gap-2 select-none" onClick={()=>{if(registerDoubleTap('panel'))setPanelMovable(true)}} onPointerDown={startPanelDrag} onPointerMove={movePanel} onPointerUp={stopMove} onPointerCancel={stopMove}>
        <div className="min-w-0"><div className="text-sm font-black">Edytujesz: {selected.tag.toUpperCase()}</div><div className="truncate text-[10px] text-white/45">{selected.id}</div></div>
        <div className="flex gap-1"><button className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5" title="Ukryj / pokaż" onClick={()=>patch(selected.id,{hidden:!selectedConfig?.hidden})}>{selectedConfig?.hidden?'👁️‍🗨️':'👁️'}</button><button className="flex size-9 items-center justify-center rounded-xl border border-red-400/30 bg-red-500/10" title="Usuń" onClick={deleteSelected}>🗑️</button><button className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5" title="Odznacz element" onClick={()=>{setSelected(null);setActiveTool(null);send({type:'bd-editor-clear-selection'})}}>✖️</button><button className="flex size-9 items-center justify-center rounded-xl border border-emerald-300/30 bg-emerald-500/10" title="Uruchom normalną funkcję elementu" onClick={()=>send({type:'bd-editor-unlock-selected',id:selected.id})}>🔑</button></div>
      </div>
      {activeTool==='content'&&<div className="space-y-3">{selectedConfig?.created?.type==='text'&&<label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs font-bold"><input type="checkbox" checked={!!selectedConfig?.countdown} onChange={e=>patch(selected.id,{countdown:e.target.checked,countdownEnd:e.target.checked?(selectedConfig?.countdownEnd||new Date(Date.now()+3600000).toISOString()):undefined})}/>⏳ Ten tekst ma być odliczaniem</label>}{(selected.countdown||selectedConfig?.countdown)?<label className="block text-xs font-bold text-white/75">🗓️ Data i godzina zakończenia odliczania<input className={field} type="datetime-local" value={selectedConfig?.countdownEnd?new Date(new Date(selectedConfig.countdownEnd).getTime()-new Date(selectedConfig.countdownEnd).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onFocus={beginEdit} onChange={e=>patchLive(selected.id,{countdownEnd:e.target.value?new Date(e.target.value).toISOString():undefined})}/><span className="mt-1 block text-[10px] text-white/45">Odliczanie aktualizuje się automatycznie. Edytujesz datę i godzinę końcową, nie wyświetlany tekst.</span></label>:selected.canEditText||selectedConfig?.created?<label className="block text-xs font-bold text-white/70">Tekst<textarea className="mt-1 min-h-20 w-full rounded-xl border border-white/15 bg-[#191c28] p-3 text-sm text-white" value={selectedConfig?.created?.text??selectedConfig?.text??selected.text} onFocus={beginEdit} onChange={e=>changeText(e.target.value)}/></label>:<p className="text-xs text-white/60">Ten element nie zawiera własnego tekstu. Wybierz dwukrotnym kliknięciem konkretny napis wewnątrz.</p>}</div>}
      {activeTool==='appearance'&&<div className="grid grid-cols-2 gap-3"><label className="text-xs font-bold text-white/70">Kolor tekstu<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.color||selected.style.color||'#ffffff'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('color',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Kolor tła<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.backgroundColor||selected.style.backgroundColor||'#171421'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('backgroundColor',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Kolor obramowania<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.borderColor||selected.style.borderColor||'#ffffff'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('borderColor',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Grubość obramowania<div className="mt-2">{range('','borderWidth',0,12,'px')}</div></label><div className="col-span-2">{range('Rozmiar tekstu','fontSize',8,96,'px')}</div><label className="text-xs font-bold text-white/70">Grubość tekstu<select className={field} value={selectedConfig?.style?.fontWeight||selected.style.fontWeight||'400'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontWeight',e.target.value)}><option value="300">Lekki</option><option value="400">Normalny</option><option value="600">Półgruby</option><option value="700">Gruby</option><option value="900">Bardzo gruby</option></select></label><label className="text-xs font-bold text-white/70">Wyrównanie tekstu<select className={field} value={selectedConfig?.style?.textAlign||selected.style.textAlign||'left'} onFocus={beginEdit} onChange={e=>updateStyleLive('textAlign',e.target.value)}><option value="left">Do lewej</option><option value="center">Środek</option><option value="right">Do prawej</option><option value="justify">Wyjustuj</option></select></label><div className="col-span-2">{range('Zaokrąglenie','borderRadius',0,100,'px')}</div><div className="col-span-2">{range('Przezroczystość','opacity',0,100,'%')}</div><label className="text-xs font-bold text-white/70">Styl tekstu<select className={field} value={selectedConfig?.style?.fontStyle||selected.style.fontStyle||'normal'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontStyle',e.target.value)}><option value="normal">Normalny</option><option value="italic">Kursywa</option></select></label><label className="text-xs font-bold text-white/70">Dekoracja tekstu<select className={field} value={selectedConfig?.style?.textDecoration||selected.style.textDecoration||'none'} onFocus={beginEdit} onChange={e=>updateStyleLive('textDecoration',e.target.value)}><option value="none">Brak</option><option value="underline">Podkreślenie</option><option value="line-through">Przekreślenie</option><option value="overline">Nadkreślenie</option></select></label><label className="text-xs font-bold text-white/70">Wielkość liter<select className={field} value={selectedConfig?.style?.textTransform||selected.style.textTransform||'none'} onFocus={beginEdit} onChange={e=>updateStyleLive('textTransform',e.target.value)}><option value="none">Bez zmian</option><option value="uppercase">WIELKIE</option><option value="lowercase">małe</option><option value="capitalize">Pierwsze litery</option></select></label><label className="text-xs font-bold text-white/70">Krój pisma<select className={field} value={selectedConfig?.style?.fontFamily||selected.style.fontFamily||'inherit'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontFamily',e.target.value)}><option value="inherit">Domyślny</option><option value="Arial, sans-serif">Arial</option><option value="Georgia, serif">Georgia</option><option value="Impact, sans-serif">Impact</option><option value="monospace">Monospace</option></select></label><label className="col-span-2 text-xs font-bold text-white/70">Cień tekstu<input className={field} value={selectedConfig?.style?.textShadow||''} placeholder="0 2px 6px #0008" onFocus={beginEdit} onChange={e=>updateStyleLive('textShadow',e.target.value)}/></label><label className="col-span-2 text-xs font-bold text-white/70">Cień elementu<input className={field} value={selectedConfig?.style?.boxShadow||''} placeholder="0 8px 24px #0006" onFocus={beginEdit} onChange={e=>updateStyleLive('boxShadow',e.target.value)}/></label></div>}
      {activeTool==='image'&&<div className="space-y-3"><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-300/40 bg-cyan-400/5 text-sm font-bold">📷 Wczytaj / podmień grafikę<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={e=>{upload(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{selected.image&&<img src={selected.image} alt="" className="max-h-24 w-full rounded-lg object-contain"/>}<label className="block text-xs font-bold text-white/70">Kadrowanie<select className={field} value={selectedConfig?.style?.objectFit||crop} onFocus={beginEdit} onChange={e=>{setCrop(e.target.value);updateStyleLive('objectFit',e.target.value)}}><option value="contain">Cała grafika</option><option value="cover">Wypełnij i przytnij</option><option value="fill">Rozciągnij</option></select></label><label className="block text-xs font-bold text-white/70">Pozycja kadru<select className={field} value={selectedConfig?.style?.objectPosition||'center'} onFocus={beginEdit} onChange={e=>updateStyleLive('objectPosition',e.target.value)}><option>center</option><option>top</option><option>bottom</option><option>left</option><option>right</option></select></label></div>}
      {activeTool==='size'&&<div className="space-y-3"><p className="text-xs text-white/55">Przesuwaj palcem po elemencie. Zmiana rozmiaru działa uchwytami zaznaczenia.</p>{range('Szerokość','width',8,1600,'px')}{range('Wysokość','height',8,1600,'px')}{range('Obrót','rotate',-180,180,'deg')}<button className="rounded-xl border border-white/15 px-3 py-2 text-xs" onClick={()=>patch(selected.id,{style:{...(selectedConfig?.style||{}),translate:'0px 0px',rotate:'0deg',scale:'1'}})}>🔄 Reset transformacji</button></div>}
      {activeTool==='action'&&<label className="block text-xs font-bold text-white/70">Adres docelowy<input className={field} value={selectedConfig?.created?.href??selectedConfig?.href??selected.href} placeholder="/missions lub https://" onFocus={beginEdit} onChange={e=>changeHref(e.target.value)}/></label>}
      {!activeTool&&<p className="text-xs text-white/60">Wybierz kategorię z paska emoji.</p>}
    </div>}
    {selected&&<div className="absolute bottom-3 left-1/2 z-[10003] flex max-w-[calc(100vw-16px)] -translate-x-1/2 gap-1 rounded-2xl border border-white/15 bg-[#10131df2] p-1.5 shadow-2xl backdrop-blur-xl">{tools.map(([emoji,label,tool])=>toolButton(emoji,label,tool))}</div>}
    <div className="pointer-events-none absolute bottom-1 left-1/2 z-[10000] -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[10px] text-white/80">{note}</div>
  </div>
}
