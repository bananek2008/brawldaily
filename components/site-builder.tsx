'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type BuilderElement = {
  text?: string
  countdownEnd?: string
  countdown?: boolean
  image?: string | null
  href?: string
  hidden?: boolean
  deleted?: boolean
  action?: 'open'|'close'|'toggle'
  targetId?: string
  openAnimation?: 'fade'|'slide-up'|'zoom'|'none'
  clickAnimation?: 'press'|'pulse'|'none'
  style?: Record<string,string>
  created?: { type:'text'|'image'|'button'|'panel'|'shape'; text:string; image:string|null; href:string; x:number; y:number; width:number; height:number; parentId?:string }
}
type DocumentModel = { elements:Record<string,BuilderElement> }
type Selected = { id:string; tag:string; text:string; href:string; image:string; hidden:boolean; width:number; height:number; style:Record<string,string>; canEditText:boolean; countdown?:boolean; ancestors?:{id:string;tag:string}[] }
type Tool = 'content'|'appearance'|'image'|'size'|'action'|'layers'
const initial:DocumentModel={elements:{}}
function withEditorFlag(address:string){
  const url=new URL(address,window.location.origin)
  url.searchParams.set('bd-editor','1')
  return url.pathname+url.search+url.hash
}
const field='mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#171923] px-3 text-sm text-white outline-none focus:border-cyan-400'

export function SiteBuilder({onExit}:{onExit?:()=>void}){
  const frame=useRef<HTMLIFrameElement>(null)
  const [isEditorOpen,setIsEditorOpen]=useState(false)
  const [previewAddress,setPreviewAddress]=useState('/')
  const page=previewAddress.split(/[?#]/,1)[0]
  const [loadedPage,setLoadedPage]=useState<string|null>(null)
  const [loadError,setLoadError]=useState(false)
  const [loadAttempt,setLoadAttempt]=useState(0)
  const ready=loadedPage===page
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
  const [crop,setCrop]=useState('cover')
  const [pageElements,setPageElements]=useState<{id:string;label:string}[]>([])
  const [layerQuery,setLayerQuery]=useState('')
  const saveInFlight=useRef(false)
  const lastAttemptedDoc=useRef<DocumentModel|null>(null)
  const uploadScope=useRef(0)
  const latestDoc=useRef(doc)
  latestDoc.current=doc
  const dirty=ready&&JSON.stringify(doc)!==JSON.stringify(savedDoc)

  const readPageElements=useCallback(()=>{
    const d=frame.current?.contentDocument
    if(!d)return []
    return Array.from(d.querySelectorAll<HTMLElement>('[data-editor-id]'))
      .filter(node=>node.dataset.bdEditorUi!=='true'&&!!node.dataset.editorId&&!node.dataset.editorId.startsWith('menu.')&&!node.closest('header,nav,[data-bd-protected-nav]'))
      .map(node=>({id:node.dataset.editorId!,label:((node.innerText||node.getAttribute('aria-label')||node.getAttribute('alt')||node.getAttribute('title')||node.tagName.toLowerCase()).replace(/\s+/g,' ').trim().slice(0,48)||node.tagName.toLowerCase())+' · '+node.tagName.toLowerCase()}))
  },[])
  const send=useCallback((message:unknown)=>frame.current?.contentWindow?.postMessage(message,location.origin),[])
  const remember=useCallback((next:DocumentModel)=>{setHistory(old=>[...old.slice(-79),doc]);setFuture([]);setDoc(next)},[doc])
  const applyDocument=useCallback((model:DocumentModel)=>{
    const d=frame.current?.contentDocument
    if(!d||d.location.pathname!==page)return
    const setDirectText=(node:HTMLElement,value:string)=>{
      const texts=Array.from(node.childNodes).filter(child=>child.nodeType===Node.TEXT_NODE)
      if(texts.length){
        texts[0].textContent=value
        texts.slice(1).forEach(child=>child.textContent='')
      }else if(node.children.length===0){
        node.textContent=value
      }else if(value){
        node.insertBefore(d.createTextNode(value),node.firstChild)
      }
    }
    for(const [id,item] of Object.entries(model.elements)){
      let node=d.querySelector<HTMLElement>('[data-editor-id="'+CSS.escape(id)+'"]')
      if(item.deleted){node?.remove();continue}
      if(item.created&&!node){
        const c=item.created
        node=d.createElement(c.type==='button'?'a':c.type==='image'?'img':'div')
        node.dataset.editorId=id
        node.dataset.builderCreated='true'
        node.style.boxSizing='border-box'
        node.style.zIndex='10'
        if(c.type==='text')node.style.fontSize='20px'
        if(c.type==='button')node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'
        if(c.type==='panel')node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'
        if(c.type==='shape')node.style.cssText+='border-radius:16px;background:#7c3aed'
        if(c.type==='image')node.style.objectFit='contain'
      }
      if(!node)continue

      if(item.created){
        const c=item.created
        const root=(c.parentId?d.querySelector<HTMLElement>('[data-editor-id="'+CSS.escape(c.parentId)+'"]'):null)||d.querySelector<HTMLElement>('main')||d.body
        if(getComputedStyle(root).position==='static')root.style.position='relative'
        if(node.parentElement!==root)root.appendChild(node)
        node.style.position='absolute'
        node.style.left=c.x+'px'
        node.style.top=c.y+'px'
        node.style.width=c.width+'px'
        node.style.height=c.height+'px'
        node.style.boxSizing='border-box'
        node.style.zIndex='10'
        if(c.type==='text'||c.type==='button'||c.type==='panel')setDirectText(node,c.text|| (c.type==='button'?'Przycisk':c.type==='panel'?'Nowy panel':''))
        if(c.type==='button')node.setAttribute('href',c.href||'#')
        if(c.type==='image'&&node.tagName==='IMG'){
          node.setAttribute('alt',c.text||'Nowa grafika')
          const image=c.image||item.image
          if(image)node.setAttribute('src',image)
          node.style.objectFit='contain'
        }
      }

      if(item.countdown===true)node.dataset.editorCountdown='true'
      else if(item.countdown===false){
        delete node.dataset.editorCountdown
        delete node.dataset.editorCountdownEnd
      }
      if(item.countdownEnd)node.dataset.editorCountdownEnd=item.countdownEnd
      if(item.hidden!=null)node.hidden=item.hidden
      if(item.text!=null&&node.tagName!=='IMG')setDirectText(node,item.text)

      const oldKeys=(node.dataset.bdEditorAppliedStyles||'').split(',').filter(Boolean)
      oldKeys.forEach(key=>node.style.removeProperty(key))
      const appliedKeys:string[]=[]
      if(item.style)for(const [key,value] of Object.entries(item.style)){
        const cssKey=key.replace(/[A-Z]/g,match=>'-'+match.toLowerCase())
        node.style.setProperty(cssKey,value,'important')
        appliedKeys.push(cssKey)
      }
      node.dataset.bdEditorAppliedStyles=appliedKeys.join(',')

      if(item.image){
        if(node.tagName==='IMG')node.setAttribute('src',item.image)
        else{
          const image=node.querySelector('img')
          if(image)image.src=item.image
          else node.style.backgroundImage='url("'+item.image+'")'
        }
      }
      if(item.href!=null){
        const link=node.closest('a')
        if(link)link.setAttribute('href',item.href)
        else node.dataset.bdEditorHref=item.href
      }
      if(item.action&&item.targetId){
        node.dataset.siteBuilderAction=item.action
        node.dataset.siteBuilderTarget=item.targetId
        node.dataset.siteBuilderOpenAnimation=item.openAnimation||'fade'
        node.dataset.siteBuilderClickAnimation=item.clickAnimation||'press'
      }else{
        delete node.dataset.siteBuilderAction
        delete node.dataset.siteBuilderTarget
      }
    }
  },[page])
  useEffect(()=>{
    if(!isEditorOpen)return
    const request=new AbortController()
    uploadScope.current++
    lastAttemptedDoc.current=null
    setLoadedPage(null);setLoadError(false);setSelected(null);setActiveTool(null)
    setShowAdd(false);setPageElements([]);setHistory([]);setFuture([]);setNote('Wczytywanie strony…')
    async function load(){
      try{
        const response=await fetch('/api/site-builder?path='+encodeURIComponent(page),{cache:'no-store',signal:request.signal})
        if(!response.ok)throw new Error(String(response.status))
        const {document:next}=await response.json()
        if(!next?.elements||typeof next.elements!=='object'||Array.isArray(next.elements))throw new Error('invalid_document')
        if(request.signal.aborted)return
        setDoc(next);setSavedDoc(next);setLoadedPage(page)
        setNote('Strona gotowa. Zmiany zapisują się automatycznie.')
      }catch{
        if(request.signal.aborted)return
        setLoadError(true);setNote('Nie udało się wczytać dokumentu. Ponów próbę przed edycją.')
      }
    }
    void load()
    return()=>{request.abort();uploadScope.current++}
  },[page,isEditorOpen,loadAttempt])
  useEffect(()=>{if(ready&&frame.current?.contentDocument?.readyState==='complete')applyDocument(doc)},[ready,doc,applyDocument])
  const save=useCallback(async():Promise<boolean>=>{
    if(!ready||saveInFlight.current)return false
    saveInFlight.current=true
    const snapshot=doc
    lastAttemptedDoc.current=snapshot
    const serialized=JSON.stringify(snapshot)
    setBusy(true);setNote('Zapisywanie…')
    try{
      const response=await fetch('/api/site-builder',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:page,document:snapshot})})
      const data=await response.json().catch(()=>({}))
      if(response.ok){
        setSavedDoc(snapshot)
        if(JSON.stringify(latestDoc.current)===serialized)setNote('Zapisano '+(data.count??Object.keys(snapshot.elements).length)+' zmian na '+page+'.')
        else setNote('Zapisano poprzednią wersję. Nowsze zmiany czekają na automatyczny zapis.')
        return true
      }
      setNote('Nie udało się zapisać: '+(data.error||response.status))
      return false
    }catch{
      setNote('Błąd połączenia podczas zapisywania. Zmiany pozostają w edytorze — spróbuj ponownie.')
      return false
    }finally{saveInFlight.current=false;setBusy(false)}
  },[doc,page,ready])
  const exitEditor=useCallback(async(destination?:()=>void)=>{
    if(saveInFlight.current){setNote('Zapis trwa. Poczekaj, aż się zakończy, a potem zamknij edytor.');return}
    if(dirty){
      if(!confirm('Masz niezapisane zmiany. Zapisać je przed wyjściem z edytora?'))return
      if(!await save())return
      if(latestDoc.current!==doc){
        setNote('Podczas zapisu pojawiły się kolejne zmiany. Zapisz je przed wyjściem.')
        return
      }
    }
    setLoadedPage(null)
    setIsEditorOpen(false)
    destination?.()
  },[dirty,doc,save])
  useEffect(()=>{
    if(!isEditorOpen||!dirty||busy||lastAttemptedDoc.current===doc)return
    const timeout=window.setTimeout(()=>{void save()},1200)
    return()=>window.clearTimeout(timeout)
  },[doc,dirty,isEditorOpen,busy,save])
  useEffect(()=>{
    if(!isEditorOpen||(!dirty&&!busy))return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''}
    addEventListener('beforeunload',warn)
    return()=>removeEventListener('beforeunload',warn)
  },[isEditorOpen,dirty,busy])
  useEffect(()=>{
    if(!isEditorOpen)return
    const onMessage=(event:MessageEvent)=>{
      if(event.origin!==location.origin||event.source!==frame.current?.contentWindow)return
      const message=event.data
      if(message?.type==='bd-editor-navigate'||message?.type==='bd-editor-route'){
        const href=message.type==='bd-editor-route'?message.path:message.href
        if(typeof href!=='string')return
        let destination:URL
        try{destination=new URL(href,location.origin)}catch{return}
        if(destination.origin!==location.origin)return
        destination.searchParams.delete('bd-editor')
        const address=destination.pathname+destination.search+destination.hash
        if(address===previewAddress||(message.type==='bd-editor-route'&&destination.pathname===page))return
        if(destination.pathname!==page){
          if(saveInFlight.current||(dirty&&!confirm('Masz niezapisane zmiany. Odrzucić je i przejść do kolejnej zakładki?'))){
            if(message.type==='bd-editor-route')send({type:'bd-editor-go',href:previewAddress})
            setNote('Pozostawiono bieżącą stronę. Najpierw zapisz zmiany.')
            return
          }
          uploadScope.current++
          setLoadedPage(null);setLoadError(false);setNote('Wczytywanie strony…')
        }
        setSelected(null);setActiveTool(null);setPreviewAddress(address)
        return
      }
      if(!ready)return
      if(message?.type==='bd-editor-select'){setSelected(message as Selected);setActiveTool(current=>current==='layers'?'layers':'content');setShowAdd(false);setPageElements(readPageElements())}
      if(message?.type==='bd-editor-clear'){setSelected(null);setActiveTool(null)}
      if(message?.type==='bd-editor-open-admin')void exitEditor(onExit)
      if(message?.type==='bd-editor-transform'&&selected&&message.id===selected.id){
        setHistory(old=>[...old.slice(-79),doc]);setFuture([])
        setDoc(old=>({...old,elements:{...old.elements,[selected.id]:{...(old.elements[selected.id]||{}),style:{...(old.elements[selected.id]?.style||{}),...message.style}}}}))
      }
    }
    addEventListener('message',onMessage)
    return()=>removeEventListener('message',onMessage)
  },[isEditorOpen,selected,doc,dirty,ready,page,previewAddress,send,readPageElements,exitEditor,onExit])
  const add=(type:'text'|'image'|'button'|'panel'|'shape')=>{
    const id='builder:'+crypto.randomUUID()
    const parentId=selectedConfig?.created?.type==='panel'?selected?.id:undefined
    const c={type,text:type==='text'?'Nowy tekst':type==='button'?'Nowy przycisk':type==='panel'?'Nowy panel':'',image:null,href:'/',x:parentId?12:32+Object.keys(doc.elements).length*12,y:parentId?12:32+Object.keys(doc.elements).length*12,width:type==='shape'?150:type==='image'?240:220,height:type==='text'?54:type==='shape'?120:type==='image'?160:76,parentId}
    const next={...doc,elements:{...doc.elements,[id]:{created:c,style:{},hidden:false}}}
    remember(next)
    const d=frame.current?.contentDocument
    if(d){
      const root=(parentId?d.querySelector<HTMLElement>('[data-editor-id="'+CSS.escape(parentId)+'"]'):null)||d.querySelector<HTMLElement>('main')||d.body
      if(getComputedStyle(root).position==='static')root.style.position='relative'
      const node=d.createElement(type==='button'?'a':type==='image'?'img':'div')
      node.dataset.editorId=id;node.dataset.builderCreated='true'
      node.style.cssText='position:absolute;left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;box-sizing:border-box;z-index:10;'
      if(type==='text'){node.textContent=c.text;node.style.fontSize='20px'}
      if(type==='button'){node.textContent=c.text;node.setAttribute('href',c.href);node.style.cssText+='display:flex;align-items:center;justify-content:center;border-radius:12px;background:#7c3aed;color:white;font-weight:700;text-decoration:none;padding:12px'}
      if(type==='panel'){node.textContent=c.text;node.style.cssText+='border:1px solid #ffffff35;border-radius:18px;background:#171421;padding:16px;color:white'}
      if(type==='shape')node.style.cssText+='border-radius:16px;background:#7c3aed'
      if(type==='image'&&node instanceof HTMLImageElement)node.alt='Nowa grafika'
      root.appendChild(node);setPageElements(readPageElements());send({type:'bd-editor-select-id',id})
    }
    setSelected({id,tag:type,text:c.text,href:c.href,image:'',hidden:false,width:c.width,height:c.height,style:{},canEditText:type!=='image'})
    setActiveTool('content');setShowAdd(false)
  }
  const undo=()=>{if(!history.length)return;setFuture(old=>[...old,doc]);setDoc(history[history.length-1]);setHistory(old=>old.slice(0,-1));setFrameVersion(v=>v+1);setNote('Cofnięto ostatnią zmianę.')}
  const redo=()=>{if(!future.length)return;setHistory(old=>[...old,doc]);setDoc(future[future.length-1]);setFuture(old=>old.slice(0,-1));setFrameVersion(v=>v+1);setNote('Przywrócono cofniętą zmianę.')}
  const resetUnsaved=()=>{if(!dirty||saveInFlight.current||!confirm('Odrzucić wszystkie niezapisane zmiany i wrócić do ostatniej zapisanej wersji tej strony?'))return;uploadScope.current++;setDoc(savedDoc);setHistory([]);setFuture([]);setSelected(null);setActiveTool(null);setFrameVersion(v=>v+1);setNote('Przywrócono ostatnią zapisaną wersję.')}
  const selectedConfig=selected?doc.elements[selected.id]||{}:null
  const beginEdit=()=>{setHistory(old=>[...old.slice(-79),doc]);setFuture([])}
  const patch=(id:string,value:Partial<BuilderElement>)=>{
    const next={...doc,elements:{...doc.elements,[id]:{...(doc.elements[id]||{}),...value}}}
    remember(next);send({type:'bd-editor-preview',id,config:next.elements[id]})
  }
  const patchMany=(updates:{id:string;value:Partial<BuilderElement>}[])=>{
    const elements={...doc.elements}
    for(const update of updates)elements[update.id]={...(elements[update.id]||{}),...update.value}
    const next={...doc,elements}
    remember(next)
    for(const update of updates)send({type:'bd-editor-preview',id:update.id,config:elements[update.id]})
  }
  const patchLive=(id:string,value:Partial<BuilderElement>)=>{
    const next={...doc,elements:{...doc.elements,[id]:{...(doc.elements[id]||{}),...value}}}
    setDoc(next);send({type:'bd-editor-preview',id,config:next.elements[id]})
  }
  const updateStyleLive=(key:string,value:string)=>{if(selected){const style={...(selectedConfig?.style||{}),[key]:value};if(key==='width')Object.assign(style,{maxWidth:'none',minWidth:'0',boxSizing:'border-box'});if(key==='height')Object.assign(style,{maxHeight:'none',minHeight:'0',boxSizing:'border-box'});if(key==='borderWidth'&&Number.parseFloat(value)>0)style.borderStyle='solid';patchLive(selected.id,{style})}}
  const upload=(file?:File)=>{
    if(!file||!selected)return
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>2.5*1024*1024){setNote('Wybierz PNG, JPG, WebP lub GIF do 2,5 MB, aby zmieścić się w limicie zapisu.');return}
    const scope=uploadScope.current
    const id=selected.id
    const reader=new FileReader()
    reader.onload=()=>{
      if(scope!==uploadScope.current||typeof reader.result!=='string')return
      const image=reader.result
      const current=latestDoc.current
      const item=current.elements[id]||{}
      if(item.deleted)return
      const updated={...item,image,...(item.created?{created:{...item.created,image}}:{})}
      setHistory(old=>[...old.slice(-79),current]);setFuture([])
      setDoc({...current,elements:{...current.elements,[id]:updated}})
      send({type:'bd-editor-preview',id,config:updated})
      setSelected(previous=>previous?.id===id?{...previous,image}:previous)
      setNote('Grafika podmieniona w podglądzie. Zmiana czeka na zapis.')
    }
    reader.onerror=()=>{if(scope===uploadScope.current)setNote('Nie udało się odczytać grafiki.')}
    reader.readAsDataURL(file)
  }
  const deleteSelected=()=>{if(!selected)return;patch(selected.id,{deleted:true});setSelected(null);setActiveTool(null);setNote('Element usunięty. Możesz cofnąć ↶; usunięcie zapisze się automatycznie.')}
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
  const visiblePageElements=pageElements.filter(item=>item.label.toLowerCase().includes(layerQuery.trim().toLowerCase())).slice(0,100)
  const tools:[string,string,Tool][]=[['✏️','Treść','content'],['🎨','Wygląd','appearance'],['🖼️','Grafika','image'],['📏','Rozmiar','size'],['⚙️','Akcja','action']]
  if(!isEditorOpen)return <div className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-7"><div className="text-center"><div className="text-4xl">🧰</div><h2 className="mt-2 text-xl font-black">Edytor strony BrawlDaily</h2><p className="mt-2 text-sm text-muted-foreground">Najpierw poznaj skróty. Edytor uruchomisz dopiero przyciskiem poniżej.</p></div><div className="grid gap-3 sm:grid-cols-2">{[['🖱️','Zaznaczanie','Stuknij element dwa razy, aby go zaznaczyć. Dwukrotne stuknięcie zaznaczonego elementu go odznacza. Zaznaczony element możesz przeciągać.'],['🔑','Uruchom funkcję','Zaznacz element, a potem użyj 🔑. Otworzy link, menu lub inną przypisaną funkcję.'],['✏️','Treść','Zmień tekst zaznaczonego elementu.'],['🎨','Wygląd','Kolor tekstu i tła, obramowanie, grubość, wyrównanie, cień i przezroczystość.'],['🖼️','Grafika','Podmień obraz, ustaw kadrowanie i pozycję grafiki.'],['📏','Rozmiar','Zmieniaj wymiary, obrót i położenie uchwytami zaznaczenia.'],['⚙️','Akcja','Wybierz adres albo połącz przycisk z oknem/panelem na stronie. Ustaw otwieranie, zamykanie i animacje.'],['↶ / ↷','Historia','Cofnij lub ponów zmianę. Zmiany zapisują się automatycznie; 💾 zapisuje od razu, ⟲ odrzuca niezapisane zmiany.'],['⏳','Odliczanie','Dodaj tekst, zaznacz go, włącz „Ten tekst ma być odliczaniem” i ustaw datę oraz godzinę końcową.'],['➕','Dodawanie','Dodawaj tekst, grafiki, przyciski i okna/panele. Potem łącz elementy akcjami z listy.'],['🚪','Wyjście','Zamknij edytor. Układ narzędzi możesz zresetować poza edytorem.']].map(([emoji,title,desc])=><div key={title} className="flex gap-3 rounded-2xl border border-border bg-secondary/40 p-3"><span className="text-2xl">{emoji}</span><div><div className="text-sm font-extrabold">{title}</div><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{desc}</p></div></div>)}</div><div className="flex flex-wrap justify-center gap-2"><button className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground" onClick={()=>setIsEditorOpen(true)}>🚀 Wejdź do edytora</button></div></div>
  return <div className="fixed inset-0 z-[9999] overflow-hidden bg-[#080a12] text-white" style={{height:'100dvh',width:'100%',overscrollBehavior:'none',touchAction:'pan-y'}}>
    <div className="relative grid h-full w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto_auto] gap-1.5 py-1.5 sm:gap-2 sm:py-2">
      <aside className="pointer-events-auto absolute inset-y-2 left-1 z-[10005] flex min-h-0 flex-col items-center gap-2 py-1 sm:left-2 select-none" aria-label="Narzędzia główne">
        <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg disabled:opacity-35 sm:size-11" title="Cofnij" aria-label="Cofnij" disabled={!history.length} onClick={undo}>↩️</button>
        <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg disabled:opacity-35 sm:size-11" title="Ponów" aria-label="Ponów" disabled={!future.length} onClick={redo}>↪️</button>
        <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg sm:size-11" title="Odrzuć niezapisane zmiany" aria-label="Odrzuć niezapisane zmiany" disabled={!dirty||busy} onClick={resetUnsaved}>🗑️</button>
        <div className="pointer-events-auto relative">
          <button className={'pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border text-lg shadow-lg sm:size-11 '+(showAdd?'border-cyan-300 bg-cyan-950':'border-white/15 bg-[#191c28]')} title="Dodaj tekst lub grafikę" aria-label="Dodaj tekst lub grafikę" disabled={!ready} onClick={()=>setShowAdd(v=>!v)}>➕</button>
          {showAdd&&<div className="pointer-events-auto absolute left-full top-0 z-[10010] ml-2 grid w-40 gap-2 rounded-2xl border border-white/15 bg-[#10131df5] p-2 shadow-2xl">
            <button className="pointer-events-auto rounded-xl border border-white/10 bg-white/5 p-2 text-left text-sm" onClick={()=>add('text')}>📝 Dodaj tekst</button>
            <button className="pointer-events-auto rounded-xl border border-white/10 bg-white/5 p-2 text-left text-sm" onClick={()=>add('image')}>🖼️ Dodaj grafikę</button>
            <button className="pointer-events-auto rounded-xl border border-white/10 bg-white/5 p-2 text-left text-sm" onClick={()=>add('button')}>🔘 Dodaj przycisk</button>
            <button className="pointer-events-auto rounded-xl border border-white/10 bg-white/5 p-2 text-left text-sm" onClick={()=>add('panel')}>▣ Dodaj okno / panel</button>
          </div>}
        </div>
        <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-300/30 bg-emerald-500/10 text-lg shadow-lg disabled:opacity-35 sm:size-11" title="Zapisz zmiany" aria-label="Zapisz zmiany" disabled={!dirty||busy} onClick={()=>void save()}>{busy?'⏳':'💾'}</button>
        <div className="pointer-events-none flex-1"/>
        <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg sm:size-11" title="Zamknij edytor" aria-label="Zamknij edytor" disabled={busy} onClick={()=>void exitEditor()}>🚪</button>
      </aside>

      <main className="relative col-start-1 row-start-1 min-h-0 min-w-0 overflow-hidden rounded-xl border border-white/20 bg-white shadow-[0_12px_42px_rgba(0,0,0,.4)]">
        {ready?<iframe key={frameVersion} ref={frame} title={'Edytor BrawlDaily '+page} src={withEditorFlag(previewAddress)} onLoad={()=>{applyDocument(latestDoc.current);setPageElements(readPageElements())}} className="absolute inset-0 block h-full w-full border-0 bg-white"/>:<div className="flex h-full flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
          <p role="status">{loadError?'Nie udało się wczytać dokumentu.':'Wczytywanie dokumentu…'}</p>
          {loadError&&<button type="button" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={()=>{setLoadError(false);setLoadAttempt(attempt=>attempt+1)}}>Ponów wczytywanie</button>}
        </div>}
        <div className="pointer-events-none absolute left-2 top-2 z-[10000] max-w-[75%] truncate rounded-full border border-black/10 bg-black/55 px-2 py-1 text-[10px] text-white">{page}</div>
      </main>

      <aside className="pointer-events-auto absolute inset-y-2 right-1 z-[10005] flex min-h-0 flex-col items-center gap-2 overflow-y-auto py-1 sm:right-2 select-none" aria-label="Narzędzia zaznaczonego elementu">
        <button className={"pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border text-lg shadow-lg sm:size-11 "+(activeTool==="layers"?"border-cyan-300 bg-cyan-950":"border-white/15 bg-[#191c28]")} title="Lista elementów i warstwy" aria-label="Lista elementów i warstwy" onClick={()=>{setActiveTool(activeTool==="layers"?null:"layers");setShowAdd(false);setPageElements(readPageElements())}}>🗂️</button>
        {selected&&<>
          <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg sm:size-11" title="Ukryj lub pokaż element" onClick={()=>patch(selected.id,{hidden:!selectedConfig?.hidden})}>{selectedConfig?.hidden?'👁️‍🗨️':'👁️'}</button>
          <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-red-400/30 bg-red-500/10 text-lg shadow-lg sm:size-11" title="Usuń zaznaczony element" onClick={deleteSelected}>🗑️</button>
          <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#191c28] text-lg shadow-lg sm:size-11" title="Odznacz element" onClick={()=>{setSelected(null);setActiveTool(null);send({type:'bd-editor-clear-selection'})}}>✖️</button>
          <button className="pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-300/30 bg-emerald-500/10 text-lg shadow-lg sm:size-11" title="Uruchom normalną funkcję elementu" onClick={()=>send({type:'bd-editor-unlock-selected',id:selected.id})}>🔑</button>
          <div className="pointer-events-auto my-1 h-px w-7 shrink-0 bg-white/20"/>
          {tools.map(([emoji,label,tool])=><button key={tool} type="button" title={label} aria-label={label} onClick={()=>setActiveTool(activeTool===tool?null:tool)} className={'pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full border text-lg shadow-lg transition sm:size-11 '+(activeTool===tool?'border-cyan-300 bg-cyan-950':'border-white/15 bg-[#191c28]')}>{emoji}</button>)}
        </>}
      </aside>

      {(activeTool==='layers'||(!!selected&&!!activeTool))?<section className="col-start-1 row-start-2 max-h-[28dvh] min-h-0 overflow-y-auto rounded-xl border border-white/15 bg-[#10131df5] p-2.5 shadow-2xl sm:p-3" style={{touchAction:'pan-y'}}>
        <div className="mb-2 flex items-center justify-between gap-2"><div className="truncate text-xs font-black">{activeTool==='layers'?'🗂️ WARSTWY I ELEMENTY':'✏️ '+(selected?.tag||'').toUpperCase()+' · '+(tools.find(([, ,tool])=>tool===activeTool)?.[1]||'')}</div><button className="rounded-full border border-white/15 px-2 py-1 text-xs" onClick={()=>setActiveTool(null)}>Zwiń ✕</button></div>
              {activeTool==='layers'&&<div className="space-y-2"><div className="flex items-center gap-2"><input className="h-9 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#191c28] px-3 text-xs text-white outline-none focus:border-cyan-400" value={layerQuery} onChange={e=>setLayerQuery(e.target.value)} placeholder="Szukaj elementu na stronie…" aria-label="Szukaj elementu na stronie"/><button className="h-9 shrink-0 rounded-xl border border-white/15 px-3 text-xs" title="Odśwież listę" onClick={()=>setPageElements(readPageElements())}>↻</button><span className="shrink-0 text-[10px] text-white/50">{visiblePageElements.length}/{pageElements.length}</span></div>{visiblePageElements.length===0?<p className="rounded-xl bg-white/5 p-3 text-xs text-white/55">{pageElements.length?'Nie znaleziono pasujących elementów.':'Nie znaleziono edytowalnych elementów na tej stronie.'}</p>:<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{visiblePageElements.map(item=><button key={item.id} title={item.label} onClick={()=>send({type:'bd-editor-select-id',id:item.id})} className={'min-w-0 truncate rounded-xl border px-2.5 py-2 text-left text-[11px] transition '+(selected?.id===item.id?'border-cyan-300 bg-cyan-950/70 text-white':'border-white/10 bg-white/5 text-white/75 hover:border-cyan-300/50')}>{item.label}</button>)}</div>}{pageElements.length>100&&<p className="text-[10px] text-white/40">Lista pokazuje maksymalnie 100 dopasowań. Wpisz nazwę, aby zawęzić wyniki.</p>}</div>}
              {selected&&activeTool==='content'&&<div className="space-y-3">{selectedConfig?.created?.type==='text'&&<label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs font-bold"><input type="checkbox" checked={!!selectedConfig?.countdown} onChange={e=>patch(selected.id,{countdown:e.target.checked,countdownEnd:e.target.checked?(selectedConfig?.countdownEnd||new Date(Date.now()+3600000).toISOString()):undefined})}/>⏳ Ten tekst ma być odliczaniem</label>}{(selected.countdown||selectedConfig?.countdown)?<label className="block text-xs font-bold text-white/75">🗓️ Data i godzina zakończenia odliczania<input className={field} type="datetime-local" value={selectedConfig?.countdownEnd?new Date(new Date(selectedConfig.countdownEnd).getTime()-new Date(selectedConfig.countdownEnd).getTimezoneOffset()*60000).toISOString().slice(0,16):''} onFocus={beginEdit} onChange={e=>patchLive(selected.id,{countdownEnd:e.target.value?new Date(e.target.value).toISOString():undefined})}/><span className="mt-1 block text-[10px] text-white/45">Odliczanie aktualizuje się automatycznie. Edytujesz datę i godzinę końcową, nie wyświetlany tekst.</span></label>:selected.canEditText||selectedConfig?.created?<label className="block text-xs font-bold text-white/70">Tekst<textarea className="mt-1 min-h-20 w-full rounded-xl border border-white/15 bg-[#191c28] p-3 text-sm text-white" value={selectedConfig?.created?.text??selectedConfig?.text??selected.text} onFocus={beginEdit} onChange={e=>changeText(e.target.value)}/></label>:<p className="text-xs text-white/60">Ten element nie zawiera własnego tekstu. Wybierz dwukrotnym kliknięciem konkretny napis wewnątrz.</p>}</div>}
      {selected&&activeTool==='appearance'&&<div className="grid grid-cols-2 gap-3"><label className="text-xs font-bold text-white/70">Kolor tekstu<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.color||selected.style.color||'#ffffff'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('color',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Kolor tła<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.backgroundColor||selected.style.backgroundColor||'#171421'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('backgroundColor',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Kolor obramowania<input className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#191c28] p-1" type="color" value={selectedConfig?.style?.borderColor||selected.style.borderColor||'#ffffff'} onPointerDown={beginEdit} onChange={e=>updateStyleLive('borderColor',e.target.value)}/></label><label className="text-xs font-bold text-white/70">Grubość obramowania<div className="mt-2">{range('','borderWidth',0,12,'px')}</div></label><div className="col-span-2">{range('Rozmiar tekstu','fontSize',8,96,'px')}</div><label className="text-xs font-bold text-white/70">Grubość tekstu<select className={field} value={selectedConfig?.style?.fontWeight||selected.style.fontWeight||'400'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontWeight',e.target.value)}><option value="300">Lekki</option><option value="400">Normalny</option><option value="600">Półgruby</option><option value="700">Gruby</option><option value="900">Bardzo gruby</option></select></label><label className="text-xs font-bold text-white/70">Wyrównanie tekstu<select className={field} value={selectedConfig?.style?.textAlign||selected.style.textAlign||'left'} onFocus={beginEdit} onChange={e=>updateStyleLive('textAlign',e.target.value)}><option value="left">Do lewej</option><option value="center">Środek</option><option value="right">Do prawej</option><option value="justify">Wyjustuj</option></select></label><div className="col-span-2">{range('Zaokrąglenie','borderRadius',0,100,'px')}</div><div className="col-span-2">{range('Przezroczystość','opacity',0,100,'%')}</div><label className="text-xs font-bold text-white/70">Styl tekstu<select className={field} value={selectedConfig?.style?.fontStyle||selected.style.fontStyle||'normal'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontStyle',e.target.value)}><option value="normal">Normalny</option><option value="italic">Kursywa</option></select></label><label className="text-xs font-bold text-white/70">Dekoracja tekstu<select className={field} value={selectedConfig?.style?.textDecoration||selected.style.textDecoration||'none'} onFocus={beginEdit} onChange={e=>updateStyleLive('textDecoration',e.target.value)}><option value="none">Brak</option><option value="underline">Podkreślenie</option><option value="line-through">Przekreślenie</option><option value="overline">Nadkreślenie</option></select></label><label className="text-xs font-bold text-white/70">Wielkość liter<select className={field} value={selectedConfig?.style?.textTransform||selected.style.textTransform||'none'} onFocus={beginEdit} onChange={e=>updateStyleLive('textTransform',e.target.value)}><option value="none">Bez zmian</option><option value="uppercase">WIELKIE</option><option value="lowercase">małe</option><option value="capitalize">Pierwsze litery</option></select></label><label className="text-xs font-bold text-white/70">Krój pisma<select className={field} value={selectedConfig?.style?.fontFamily||selected.style.fontFamily||'inherit'} onFocus={beginEdit} onChange={e=>updateStyleLive('fontFamily',e.target.value)}><option value="inherit">Domyślny</option><option value="Arial, sans-serif">Arial</option><option value="Georgia, serif">Georgia</option><option value="Impact, sans-serif">Impact</option><option value="monospace">Monospace</option></select></label><label className="col-span-2 text-xs font-bold text-white/70">Cień tekstu<input className={field} value={selectedConfig?.style?.textShadow||''} placeholder="0 2px 6px #0008" onFocus={beginEdit} onChange={e=>updateStyleLive('textShadow',e.target.value)}/></label><label className="col-span-2 text-xs font-bold text-white/70">Cień elementu<input className={field} value={selectedConfig?.style?.boxShadow||''} placeholder="0 8px 24px #0006" onFocus={beginEdit} onChange={e=>updateStyleLive('boxShadow',e.target.value)}/></label></div>}
      {selected&&activeTool==='image'&&<div className="space-y-3"><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-300/40 bg-cyan-400/5 text-sm font-bold">📷 Wczytaj / podmień grafikę<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={e=>{upload(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{selected.image&&<img src={selected.image} alt="" className="max-h-24 w-full rounded-lg object-contain"/>}<label className="block text-xs font-bold text-white/70">Kadrowanie<select className={field} value={selectedConfig?.style?.objectFit||crop} onFocus={beginEdit} onChange={e=>{setCrop(e.target.value);updateStyleLive('objectFit',e.target.value)}}><option value="contain">Cała grafika</option><option value="cover">Wypełnij i przytnij</option><option value="fill">Rozciągnij</option></select></label><label className="block text-xs font-bold text-white/70">Pozycja kadru<select className={field} value={selectedConfig?.style?.objectPosition||'center'} onFocus={beginEdit} onChange={e=>updateStyleLive('objectPosition',e.target.value)}><option>center</option><option>top</option><option>bottom</option><option>left</option><option>right</option></select></label></div>}
      {selected&&activeTool==='size'&&<div className="space-y-3"><p className="text-xs text-white/55">Przesuwaj palcem po elemencie. Zmiana rozmiaru działa uchwytami zaznaczenia.</p>{range('Szerokość','width',8,1600,'px')}{range('Wysokość','height',8,1600,'px')}{range('Obrót','rotate',-180,180,'deg')}<button className="rounded-xl border border-white/15 px-3 py-2 text-xs" onClick={()=>patch(selected.id,{style:{...(selectedConfig?.style||{}),translate:'0px 0px',rotate:'0deg',scale:'1'}})}>🔄 Reset transformacji</button></div>}
      {selected&&activeTool==='action'&&<div className="space-y-3">
        <label className="block text-xs font-bold text-white/70">Działanie po kliknięciu<select className={field} value={selectedConfig?.action||'navigate'} onFocus={beginEdit} onChange={e=>{const value=e.target.value;if(value==='navigate')patch(selected.id,{action:undefined,targetId:undefined});else patchMany([{id:selected.id,value:{action:value as 'open'|'close'|'toggle'}},...((value==='open'||value==='toggle')&&selectedConfig?.targetId?[{id:selectedConfig.targetId,value:{hidden:true}}]:[])])}}><option value="navigate">Otwórz adres / normalna funkcja</option><option value="open">Otwórz wybrany element</option><option value="close">Zamknij wybrany element</option><option value="toggle">Przełącz widoczność elementu</option></select></label>
        {selectedConfig?.action&&<>
          <label className="block text-xs font-bold text-white/70">Element, którym ten przycisk steruje<select className={field} value={selectedConfig.targetId||''} onFocus={beginEdit} onChange={e=>{const id=e.target.value;patchMany([{id:selected.id,value:{targetId:id}},...(id&&(selectedConfig.action==='open'||selectedConfig.action==='toggle')?[{id,value:{hidden:true}}]:[])])}}><option value="">Wybierz element ze strony…</option>{pageElements.filter(item=>item.id!==selected.id).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="block text-xs font-bold text-white/70">Animacja otwierania<select className={field} value={selectedConfig.openAnimation||'fade'} onFocus={beginEdit} onChange={e=>patch(selected.id,{openAnimation:e.target.value as 'fade'|'slide-up'|'zoom'|'none'})}><option value="fade">Płynne pojawienie</option><option value="slide-up">Wysunięcie od dołu</option><option value="zoom">Powiększenie</option><option value="none">Bez animacji</option></select></label>
          <label className="block text-xs font-bold text-white/70">Animacja kliknięcia przycisku<select className={field} value={selectedConfig.clickAnimation||'press'} onFocus={beginEdit} onChange={e=>patch(selected.id,{clickAnimation:e.target.value as 'press'|'pulse'|'none'})}><option value="press">Delikatne wciśnięcie</option><option value="pulse">Krótki puls</option><option value="none">Bez animacji</option></select></label>
          <p className="text-[11px] leading-relaxed text-white/55">Wybrany element zostanie ukryty w edytorze i na stronie. Przycisk otworzy go dopiero po kliknięciu; możesz dodać drugi przycisk z akcją „Zamknij”, wskazujący to samo okno.</p>
        </>}
        {!selectedConfig?.action&&<label className="block text-xs font-bold text-white/70">Adres docelowy<input className={field} value={selectedConfig?.created?.href??selectedConfig?.href??selected.href} placeholder="/missions lub https://" onFocus={beginEdit} onChange={e=>changeHref(e.target.value)}/></label>}
      </div>}
      {!activeTool&&<p className="text-xs text-white/60">Wybierz kategorię z paska emoji.</p>}
      </section>:null}
    <p role="status" className="col-start-1 row-start-3 mx-12 min-w-0 text-pretty text-center text-sm text-white/75">{note}</p>
    </div>
  </div>
}
