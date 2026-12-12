import {TimeMailbox} from './TimeMailbox'
import {JournalUpdates} from './JournalUpdates'
import type {JournalUpdate} from './useUnreadActivity'
import {JournalTimeline} from './JournalTimeline'
import {waitForBookPaint} from './book-paint'
import {schedulePreviewWarmup} from './preview-warmup'
import {adjacentJournalPhotoIds} from './preview-preload'
import {bindBookTouch,type BookTouchInput} from './book-touch'
import {MediaImage} from './MediaImage'
import {isVideoType} from '../supabase/functions/_shared/media-files'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,BookOpen,ChevronLeft,ChevronRight,Feather,Heart,LockKeyhole,Mail,Pause,Play,Search,X} from 'lucide-react'
import type {Entry,Photo} from './lib'
import {CachedImage} from './CachedImage'
import {VoicePlayer} from './VoiceNotes'
import {JournalVoiceProvider,JournalPhotoVoices} from './JournalVoices'
import {buildScrapbook,type ScrapbookPage} from './scrapbook'
import {journalTurnProgress,journalTurnFaces,mobileBookTurnProgress,mobileBookShouldCommit} from './journal-turn'
import {photoMemoryText} from './journal-dedup'
import type {PointerEvent as ReactPointerEvent,CSSProperties} from 'react'
import './memory-journal.css'
import './journal-depth.css'

type BookPointer=BookTouchInput
type Props={updates?:JournalUpdate[];loadError?:string;mailTarget?:string|null;unreadTarget?:string;requestMore?:()=>Promise<void>;hasMore?:boolean;loadingMore?:boolean;entries:Entry[];photos:Photo[];userId:string;busy:boolean;author:(id:string)=>string;write:(kind:'diary'|'letter'|'time')=>void;edit:(entry:Entry)=>void;archive:(entry:Entry)=>void;openPhoto:(photo:Photo)=>void;editPhoto:(photo:Photo)=>void}
const labels={photo:'照片回忆',diary:'日记',letter:'写给你的信'}
function useSinglePage(){
 const [single,setSingle]=useState(()=>matchMedia('(max-width:760px)').matches)
 useEffect(()=>{const media=matchMedia('(max-width:760px)'),change=()=>setSingle(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[])
 return single
}
export function MemoryJournal(props:Props){
 const {entries,photos,write}=props
 const allPages=useMemo(()=>buildScrapbook(entries,photos),[entries,photos])
 const [filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[index,setIndex]=useState(0)
 const located=useRef('')
 useEffect(()=>{
  if(!props.unreadTarget||located.current===props.unreadTarget)return
  if(props.updates&&props.updates.length>1){located.current=props.unreadTarget;setFilter('updates');setQuery('');return}
  const entry=entries.find(e=>e.id===props.unreadTarget)
  if(entry||props.mailTarget){located.current=props.unreadTarget;setFilter(props.mailTarget?'mail':entry?.journal_type==='letter'?'letter':'diary');setQuery('')}
 },[props.unreadTarget,props.mailTarget,props.updates,entries])
 useEffect(()=>{const show=()=>setFilter('mail');window.addEventListener('time-letter-sealed',show);return()=>window.removeEventListener('time-letter-sealed',show)},[])
 const browsingBook=filter==='all'||filter==='photo'
 const [turn,setTurn]=useState<{direction:1|-1;source:number;progress:number;dragging:boolean;duration:number;settling?:boolean}|null>(null),[reading,setReading]=useState<ScrapbookPage|null>(null)
 const book=useRef<HTMLDivElement>(null)
 const gesture=useRef<{x:number;y:number;width:number;pointer:number;direction?:1|-1;progress:number;active:boolean;touch:boolean}|null>(null)
 const mobileSheets=useRef<{front:(ScrapbookPage|undefined)[];target:(ScrapbookPage|undefined)[]}|null>(null)
 const handoff=useRef<(()=>void)|undefined>(undefined)
 const suppressClick=useRef(false)
 const timers=useRef<ReturnType<typeof setTimeout>[]>([])
 const single=useSinglePage(),step=2
 const [autoSeconds,setAutoSeconds]=useState(15),[autoPaused,setAutoPaused]=useState(false)
 const pages=useMemo(()=>allPages.filter(p=>(filter==='all'||(filter==='photo'?p.allPhotos.length>0:p.kind===filter))&&(!query.trim()||`${p.title} ${p.fullText} ${p.date}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),[allPages,filter,query])
 const livePages=useRef(pages);livePages.current=pages
 const pageSet=useRef(pages),pageAnchor=useRef('')
 let anchoredIndex=index
 if(pageSet.current!==pages){const found=pages.findIndex(p=>p.id===pageAnchor.current);if(found>=0)anchoredIndex=found;pageSet.current=pages}
 const base=Math.floor(Math.min(anchoredIndex,Math.max(0,pages.length-1))/step)*step
 useLayoutEffect(()=>{pageAnchor.current=pages[base]?.id||'';if(index!==base)setIndex(base)},[base,pages])
 useEffect(()=>{if(browsingBook&&!turn&&props.hasMore&&base+step*3>=pages.length)void props.requestMore?.()},[filter,base,pages.length,Boolean(turn),props.hasMore])
 useEffect(()=>{if(browsingBook&&!turn)return schedulePreviewWarmup(adjacentJournalPhotoIds(pages,base,step))},[filter,base,pages,Boolean(turn)])
 const autoEnded=base+step>=pages.length
 const autoMove=useRef(()=>{});autoMove.current=()=>move(1)
 useEffect(()=>{
  if(!browsingBook||!autoSeconds||autoPaused||autoEnded||turn||reading||props.busy)return
  let timer:ReturnType<typeof setTimeout>
  const advance=()=>{
   // Keep the current page while reading a dialog, recording, playing audio,
   // dragging, or away from the tab. Never catch up with a burst of page turns.
   if(document.visibilityState!=='visible'||gesture.current||document.querySelector('[aria-modal="true"]')||Array.from(document.querySelectorAll<HTMLMediaElement>('audio,video')).some(audio=>!audio.paused&&!audio.ended)){
    timer=setTimeout(advance,1000);return
   }
   autoMove.current()
  }
  const restart=()=>{clearTimeout(timer);if(document.visibilityState==='visible')timer=setTimeout(advance,autoSeconds*1000)}
  restart();document.addEventListener('visibilitychange',restart)
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',restart)}
 },[filter,autoSeconds,autoPaused,autoEnded,base,step,pages,turn,reading,props.busy])
 useEffect(()=>{setIndex(0);setTurn(null);gesture.current=null;timers.current.forEach(clearTimeout);timers.current=[];handoff.current?.()},[filter,query])
 useEffect(()=>()=>{timers.current.forEach(clearTimeout);handoff.current?.()},[])
 useEffect(()=>{setTurn(null);gesture.current=null;timers.current.forEach(clearTimeout);timers.current=[];handoff.current?.()},[single])
 function finishTurn(direction:1|-1,source:number,progress:number,commit:boolean){
  const duration=Math.max(220,Math.round((single?620:920)*Math.abs((commit?1:0)-progress)))
  const targetId=single?mobileSheets.current?.target[0]?.id:undefined
  setTurn({direction,source,progress:commit?1:0,dragging:false,duration})
  timers.current=[setTimeout(()=>{
   const complete=()=>{setTurn(null);mobileSheets.current=null;suppressClick.current=false;timers.current=[];handoff.current=undefined}
   if(commit){if(targetId)pageAnchor.current=targetId;const target=targetId?livePages.current.findIndex(p=>p.id===targetId):-1;setIndex(target>=0?target:source+direction*step)}
   if(single&&commit){
    setTurn(value=>value?{...value,settling:true}:value)
    const expected=mobileSheets.current?.target.reduce((sum,page)=>sum+(page?.photos.length||0),0)||0
    let cancel:undefined|(()=>void)
    const frame=requestAnimationFrame(()=>{if(book.current)cancel=waitForBookPaint(book.current,expected,complete);else complete()})
    handoff.current=()=>{cancelAnimationFrame(frame);cancel?.()}
   }else complete()
  },duration+35)]
 }
 function move(direction:1|-1){
  const next=base+direction*step
  if(turn||next<0||next>=pages.length)return
  if(single)captureMobile(base,direction)
  setTurn({direction,source:base,progress:0,dragging:true,duration:0})
  timers.current=[setTimeout(()=>finishTurn(direction,base,0,true),30)]
 }
 function captureMobile(source:number,direction:1|-1){mobileSheets.current={front:[pages[source],pages[source+1]],target:[pages[source+direction*step],pages[source+direction*step+1]]}}
 function startDrag(e:BookPointer){
  if(turn||!e.isPrimary||e.button!==0)return
  const target=e.target as HTMLElement,button=target.closest('button')
  if((button&&!button.closest('.journal-photo-collage'))||target.closest('input,textarea,audio,a,.journal-page-voices')||!single&&target.closest('.journal-handwriting'))return
  suppressClick.current=false
  gesture.current={x:e.clientX,y:e.clientY,width:e.currentTarget.clientWidth,pointer:e.pointerId,progress:0,active:false,touch:!!e.touch}
 }
 function drag(e:BookPointer){
  const g=gesture.current;if(!g||g.pointer!==e.pointerId)return
  const dx=e.clientX-g.x,dy=e.clientY-g.y
  if(!g.active){
   if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){gesture.current=null;return}
   if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.2)return
   const direction:1|-1=single?(dx>0?1:-1):(dx<0?1:-1),next=base+direction*step
   if(next<0||next>=pages.length){gesture.current=null;return}
   g.direction=direction;g.active=true;if(single)captureMobile(base,direction);!e.touch&&e.currentTarget.setPointerCapture(e.pointerId)
  }
  e.preventDefault();g.progress=single?mobileBookTurnProgress(g.x,e.clientX,g.width,g.direction!):journalTurnProgress(g.x,e.clientX,g.width,g.direction!,false)
  setTurn({direction:g.direction!,source:base,progress:g.progress,dragging:true,duration:0})
 }
 function endDrag(e:BookPointer,cancel=false){
  const g=gesture.current;if(!g||g.pointer!==e.pointerId)return
  gesture.current=null
  if(g.active){
   suppressClick.current=true
   const commit=single?mobileBookShouldCommit(g.progress,cancel):g.progress>=.22
   finishTurn(g.direction!,base,g.progress,!cancel&&commit)
  }
  if(!e.touch&&e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
 }
 const touchHandlers=useRef({startDrag,drag,endDrag});touchHandlers.current={startDrag,drag,endDrag}
 useEffect(()=>{
  const element=book.current;if(!single||!element)return
  return bindBookTouch(element,{start:e=>touchHandlers.current.startDrag(e),move:e=>touchHandlers.current.drag(e),end:(e,cancel)=>touchHandlers.current.endDrag(e,cancel)})
 },[single,base,browsingBook])
 const faces=turn&&!single?journalTurnFaces(turn.source,step,turn.direction):null
 const first=pages[faces?.underLeft??base],second=pages[faces?.underRight??base+1]
 const front=faces?pages[faces.front]:undefined,back=faces?pages[faces.back]:undefined
 function leaf(page:ScrapbookPage|undefined,number:number,passive=false){
  return page?<JournalLeaf key={page.id} page={page} number={number} {...props} passive={passive} read={()=>setReading(page)}/>:<div className="journal-leaf journal-endpaper"><Heart size={32}/><h2>下一页，等我们一起写。</h2><p>故事还长，慢慢收藏。</p>{!passive&&<button onClick={()=>write('diary')}><Feather size={16}/>留下今天的回忆</button>}</div>
 }
 const autoControls=<div className="journal-auto-controls" aria-label="自动翻页设置"><label>自动翻页<select aria-label="自动翻页间隔" value={autoSeconds} onChange={e=>{setAutoSeconds(Number(e.target.value));setAutoPaused(false)}}><option value={0}>不自动翻页</option>{[5,10,15,30,60].map(seconds=><option key={seconds} value={seconds}>每 {seconds} 秒</option>)}</select></label><button disabled={!autoSeconds||pages.length<=step||Boolean(turn)} onClick={()=>{if(autoEnded){setIndex(0);setAutoPaused(false)}else setAutoPaused(value=>!value)}}>{autoPaused||autoEnded?<Play size={14}/>:<Pause size={14}/>} {autoEnded?'从头播放':autoPaused?'继续':'暂停'}</button><span>{!autoSeconds?'手动翻页':autoEnded?'已翻到最后一页':autoPaused?'已暂停':'自动翻阅中'}</span></div>
 const voicePhotos=!browsingBook?[]:[...new Map([...(first?.allPhotos||[]),...(second?.allPhotos||[]),...(reading?.allPhotos||[])].map(photo=>[photo.id,photo])).values()]
 const voicePrefetchGroups=!browsingBook?[]:[...pages.slice(base+step,base+step*2),...pages.slice(Math.max(0,base-step),base)].filter(page=>page.layout==='writing').map(page=>page.allPhotos)
 return <JournalVoiceProvider userId={props.userId} photos={voicePhotos} prefetchGroups={voicePrefetchGroups}><div className="memory-journal">
  <header className="memory-journal-heading"><div><span className="journal-overline">OUR DAYS, BOUND TOGETHER</span><h1>把我们，写成一本书<span>♡</span></h1><p>照片里的瞬间，信里的想念，都留在这一页。</p></div><div className="journal-write-actions"><button className="button secondary" onClick={()=>write('letter')}><Mail size={16}/>写封信</button><button className="button" onClick={()=>write('diary')}><Feather size={16}/>记下今天</button></div></header>
  <div className="journal-shelf"><div className="journal-filters" aria-label="手账内容">{[['all','整本回忆'],['photo','照片'],['diary','日记'],['letter','信件'],['mail','时光信箱']].map(([value,label])=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div>{filter!=='mail'&&filter!=='updates'&&<label className="journal-search"><Search size={16}/><input type="search" aria-label="搜索手账" placeholder="找一个日子、一句想念" value={query} onChange={e=>setQuery(e.target.value)}/></label>}</div>
  {props.updates&&props.updates.length>1&&<button className="journal-updates-button" aria-pressed={filter==='updates'} onClick={()=>setFilter('updates')}>本次新增 · {props.updates.length} 条</button>}
  {filter==='updates'&&props.updates?<JournalUpdates updates={props.updates} entries={entries} author={props.author}/>:filter==='mail'?<TimeMailbox userId={props.userId} author={props.author} write={()=>write('time')}/>:filter==='diary'||filter==='letter'?<JournalTimeline entries={entries} kind={filter} query={query} userId={props.userId} busy={props.busy} author={props.author} edit={props.edit} archive={props.archive}/>:pages.length?<>
   {single&&autoControls}
   {single&&<nav className="journal-mobile-navigation" aria-label="手机手动翻页"><button disabled={base===0||Boolean(turn)} onClick={()=>move(-1)}><ChevronLeft size={18}/>上一组</button><span aria-live="polite">{Math.floor(base/step)+1} / {Math.ceil(pages.length/step)}</span><button disabled={base+step>=pages.length||Boolean(turn)} onClick={()=>move(1)}>下一组<ChevronRight size={18}/></button></nav>}
   <section className={'journal-book-scene'+(single?' single-page':'')} aria-label="翻页回忆手账" tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'){e.preventDefault();move(1)}if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}}}>
    <div className="journal-book-shadow"/><div ref={book} data-turn-phase={turn?.settling?'handoff':turn?'turning':'idle'} className={'journal-book depth-book'+(single?' mobile-spread':'')+(single&&turn?' mobile-curl-active':'')+(turn?.dragging?' is-grabbing':'')} aria-busy={Boolean(turn)} onPointerDown={e=>{if(!(single&&(e.pointerType==='touch'||gesture.current?.touch)))startDrag(e)}} onPointerMove={e=>{if(!(single&&(e.pointerType==='touch'||gesture.current?.touch)))drag(e)}} onPointerUp={e=>{if(!(single&&(e.pointerType==='touch'||gesture.current?.touch)))endDrag(e)}} onPointerCancel={e=>{if(!(single&&(e.pointerType==='touch'||gesture.current?.touch)))endDrag(e,true)}} onLostPointerCapture={e=>{if(!(single&&(e.pointerType==='touch'||gesture.current?.touch))&&gesture.current?.active)endDrag(e,true)}} onDragStart={e=>e.preventDefault()} onClickCapture={e=>{if(suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false}}}>
     {single&&<span className="journal-binding-ring" aria-hidden="true"/>}
     <div className="journal-panel journal-panel-left" inert={Boolean(turn)&&!single}>{leaf(first,(faces?.underLeft??base)+1)}</div>
     {(!single||second?.layout!=='keepsake')&&<div className="journal-panel journal-panel-right" inert={Boolean(turn)&&!single}>{leaf(second,(faces?.underRight??base+1)+1)}</div>}
     {single&&turn&&mobileSheets.current&&<div className="mobile-book-turn" aria-hidden="true" inert style={{'--mobile-turn-angle':`${-turn.direction*180*turn.progress}deg`,'--mobile-turn-duration':`${turn.duration}ms`,'--mobile-turn-shade':Math.sin(turn.progress*Math.PI)*.32} as CSSProperties}>
      <div className="mobile-turn-destination">{mobileSheets.current.target.map((page,i)=><div className={'journal-panel journal-panel-'+(i?'right':'left')} key={i}>{page?.layout==='keepsake'&&i===1?null:leaf(page,turn.source+turn.direction*step+i+1,true)}</div>)}</div>
      <div className={'mobile-curl-sheet '+(turn.direction===1?'curl-right':'curl-left')}><div className="mobile-curl-front">{mobileSheets.current.front.map((page,i)=><div className={'journal-panel journal-panel-'+(i?'right':'left')} key={i}>{page?.layout==='keepsake'&&i===1?null:leaf(page,turn.source+i+1,true)}</div>)}<div className="mobile-curl-shade"/></div><div className="mobile-curl-back"><Heart size={25}/></div></div>
     </div>}
     {!single&&turn&&<div className={'journal-live-turn '+(turn.direction===1?'live-forward':'live-back')} aria-hidden="true" inert style={{'--turn-angle':`${turn.direction*180*turn.progress*-1}deg`,'--turn-duration':`${turn.duration}ms`} as CSSProperties}><div className="journal-turn-face turn-face-front">{leaf(front,(faces?.front??0)+1,true)}</div><div className="journal-turn-face turn-face-back">{leaf(back,(faces?.back??0)+1,true)}</div><div className="journal-turn-shade" style={{opacity:Math.sin(turn.progress*Math.PI)*.25}}/></div>}
    </div>
    <p className="journal-drag-hint">{single?'向右拖动书页翻到下一组 · 向左拖回上一组':'拖动书页边缘翻页 · 也可使用下方箭头'}</p>
   </section>
   <nav className="journal-pagination" aria-label="手账翻页"><button aria-label="上一页" disabled={base===0||Boolean(turn)} onClick={()=>move(-1)}><ChevronLeft size={19}/></button><div aria-live="polite"><strong>{base+1}{second?` — ${base+2}`:''}</strong><span> / {pages.length} 页</span></div><button aria-label="下一页" disabled={base+step>=pages.length||Boolean(turn)} onClick={()=>move(1)}><ChevronRight size={19}/></button></nav>
   {!single&&autoControls}
   <p className="journal-footnote"><BookOpen size={13}/>翻一页，回到那一天<span>私人日记依然只属于你</span></p>
  </>:<div className="journal-empty"><BookOpen size={42}/><h2>{allPages.length?'这一页暂时没有找到':'我们的故事，从这里开始'}</h2><p>{allPages.length?'换个词，或看看整本回忆。':'相册里的照片会自动入册，也可以先写一封信。'}</p><button className="button" onClick={()=>allPages.length?(setQuery(''),setFilter('all')):write('diary')}>{allPages.length?'查看全部回忆':'写下第一篇'}</button></div>}
  {browsingBook&&props.hasMore&&<div className="media-load-more">
   {props.loadError&&<p role="alert">{props.loadError}</p>}
   <button className="button secondary" disabled={props.loadingMore} onClick={()=>void props.requestMore?.()}>{props.loadingMore?'正在准备更多回忆…':props.loadError?'重试加载':'加载更多回忆'}</button>
  </div>}
  {reading&&<JournalReader key={reading.id} page={reading} {...props} close={()=>setReading(null)}/>}
 </div></JournalVoiceProvider>
}

function JournalPhotos({photos,open,eager=false}:{photos:Photo[];open:(photo:Photo)=>void;eager?:boolean}){
 return <div className={'journal-photo-collage collage-'+photos.length}>{photos.map((photo,i)=><figure key={photo.id} style={{'--photo-tilt':`${[ -4,3,-2][i%3]}deg`} as React.CSSProperties}><button onClick={()=>open(photo)} aria-label={'查看照片：'+(photo.caption||'那一天')}><MediaImage photo={photo} alt={photo.caption||'我们的回忆照片'} eager={eager}/></button><figcaption>{isVideoType(photo.content_type)&&'▶ 视频 · '}{photo.caption||'和你在一起的某一刻'}</figcaption></figure>)}</div>
}
function JournalLeaf({page,number,read,passive=false,...props}:Props&{page:ScrapbookPage;number:number;read:()=>void;passive?:boolean}){
 const {entry}=page
 const date=page.date?new Date(page.date+'T12:00:00'):null
 return <article className={'journal-leaf leaf-'+page.kind+(page.photos.length?' has-photos':' text-only')+(passive?' journal-leaf-snapshot':'')+' leaf-layout-'+page.layout}>
  <header className="journal-leaf-meta"><span>{date?<><b>{String(date.getDate()).padStart(2,'0')}</b><span>{date.getFullYear()} / {String(date.getMonth()+1).padStart(2,'0')}</span></>:<><Heart size={26}/><span>日期待补</span></>}</span><small>{entry?.private?<><LockKeyhole size={12}/>仅自己可见</>:labels[page.kind]}</small></header>
  <div className="journal-leaf-title"><span>{page.kind==='letter'?'DEAR YOU':page.kind==='photo'?'LITTLE MOMENTS':'A DAY TO REMEMBER'}</span><h2>{page.title}{page.part>0&&<small> · 续</small>}</h2></div>
  {Boolean(page.photos.length)&&<JournalPhotos photos={page.photos} open={props.openPhoto} eager/>}
  {page.layout==='writing'&&<div className="journal-handwriting"><p>{page.text||'照片已经替我们记住这一刻，想说的话可以慢慢补上。'}</p></div>}{page.layout==='keepsake'&&<div className="journal-quiet-page"><Heart size={38}/><p>故事还在继续，<br/>想说的话写在另一页。</p></div>}
  {page.missingPhotos>0&&page.part===0&&<small className="journal-unavailable">有 {page.missingPhotos} 张关联照片暂不可用，文字仍完整保留。</small>}
  <div className="journal-page-voices">{!passive&&page.layout==='writing'&&page.part===0&&(entry?<VoicePlayer target={{entryId:entry.id}}/>:<JournalPhotoVoices photos={page.allPhotos}/>)}</div>
  <footer className="journal-leaf-footer"><span>{entry?props.author(entry.owner_id):'我们的小小收藏'}{page.parts>1&&` · ${page.part+1}/${page.parts}`}</span><button onClick={read}>展开阅读<ArrowUpRight size={13}/></button><i>{number}</i></footer>
 </article>
}
function JournalReader({page,close,...props}:Props&{page:ScrapbookPage;close:()=>void}){
 const dialog=useRef<HTMLElement>(null),entry=page.entry
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow
  document.body.style.overflow='hidden';dialog.current?.querySelector<HTMLButtonElement>('button')?.focus()
  return()=>{document.body.style.overflow=overflow;previous?.focus()}
 },[])
 return <div className="modal-backdrop journal-reader-backdrop" onClick={close}><section ref={dialog} className="journal-reader" role="dialog" aria-modal="true" aria-labelledby="journal-read-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{
  if(e.key==='Escape'){e.stopPropagation();close()}
  if(e.key==='Tab'){const buttons=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),audio')||[]);if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus()}}
 }}><header><div><span>{page.date||'某一天'} · {labels[page.kind]}{entry?.private?' · 仅自己可见':''}</span><h2 id="journal-read-title">{page.title}</h2></div><button aria-label="关闭阅读" onClick={close}><X/></button></header><div className="journal-reader-body"><JournalPhotos photos={page.allPhotos} open={photo=>{close();props.openPhoto(photo)}}/><p>{page.fullText||'这一刻，照片已经替我们记住。'}</p>{entry&&<VoicePlayer target={{entryId:entry.id}}/>}{entry&&<p>{photoMemoryText(page.allPhotos.filter(photo=>photo.story))}</p>}<JournalPhotoVoices photos={page.allPhotos}/>{page.allPhotos.map(photo=><div className="journal-photo-record" key={photo.id}><strong>{photo.caption||'照片回忆'}</strong><button onClick={()=>{close();props.editPhoto(photo)}}>编辑照片信息</button></div>)}</div><footer>{entry&&entry.owner_id===props.userId&&<><button className="button" disabled={props.busy} onClick={()=>{close();props.edit(entry)}}><Feather size={15}/>编辑{page.kind==='letter'?'信件':'日记'}与语音</button><button className="button secondary" disabled={props.busy} onClick={()=>{if(window.confirm('将这篇记录移入回收站？相册照片会继续保留。')){close();props.archive(entry)}}}>移入回收站</button></>}<button className="button secondary" onClick={close}>合上这一页</button></footer></section></div>
}
