import {useContext,useEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {ArrowUpRight,BookHeart,CalendarHeart,ChevronLeft,ChevronRight,Heart,Mail,X} from 'lucide-react'
import {HomePeople} from './PhotoReplies'
import {MediaImage} from './MediaImage'
import {MemoryViewer} from './MemoryViewer'
import {VoicePlayer} from './VoiceNotes'
import {shanghaiCalendarDate} from './calendar-date'
import {decodeJournalEntry} from './journal-content'
import {explain,media,supabase,type Entry,type Photo} from './lib'
import {openSignedDownload} from './signed-download'
import {YearReport} from './YearReport'

type MemoryDate={day:string;cover_id:string|null;media_count:number;letter_count:number;diary_count:number;plan_count:number}
const today=()=>shanghaiCalendarDate(new Date().toISOString())
const labels=['周一','周二','周三','周四','周五','周六','周日']
function useDates(month:string|null){
 const [data,setData]=useState<MemoryDate[]>(),[failed,setFailed]=useState(false),[version,retry]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  setFailed(false);setData(undefined)
  void supabase.rpc('memory_dates',{p_month:month?month+'-01':null}).abortSignal(controller.signal).then(r=>{
   if(controller.signal.aborted)return
   setFailed(Boolean(r.error));setData(r.data||[])
  })
  return()=>controller.abort()
 },[month,version])
 return {data,failed,reload:()=>retry(n=>n+1)}
}

function DayMemories({day,open}:{day:string;open:(photo:Photo)=>void}){
 const {members}=useContext(HomePeople)
 const [photos,setPhotos]=useState<Photo[]>([]),[entries,setEntries]=useState<Entry[]>([])
 const [limit,setLimit]=useState(24),[busy,setBusy]=useState(true),[failed,setFailed]=useState(false),[version,retry]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  setBusy(true);setFailed(false)
  void Promise.all([
   supabase.from('photos').select('*').eq('taken_on',day).eq('ready',true).is('deleted_at',null)
    .order('created_at',{ascending:false}).order('id').limit(limit+1).abortSignal(controller.signal),
   supabase.rpc('shared_day_entries',{p_day:day}).abortSignal(controller.signal)
  ]).then(([pictures,writing])=>{
   if(controller.signal.aborted)return
   setBusy(false)
   if(pictures.error||writing.error){setFailed(true);return}
   setPhotos(pictures.data||[]);setEntries((writing.data||[]).map(decodeJournalEntry))
  })
  return()=>controller.abort()
 },[day,limit,version])
 return <section className="day-memories">
  <h3><CalendarHeart size={18}/>{day.replaceAll('-',' / ')}</h3>
  <div className="date-media">{photos.slice(0,limit).map(photo=><button key={photo.id} onClick={()=>open(photo)}>
   <MediaImage photo={photo} alt={photo.caption||'查看当天的照片'}/>{photo.content_type?.startsWith('video/')&&<span>视频</span>}
  </button>)}</div>
  {photos.length>limit&&<button disabled={busy} onClick={()=>setLimit(n=>n+24)}>继续看照片</button>}
  {entries.map(e=>{
   const mail=String(e.kind)==='mail'||e.journal_type==='letter',plan=e.kind==='wish'||e.kind==='anniversary'
   const Icon=mail?Mail:plan?Heart:BookHeart
   return <details key={e.id} className="day-writing">
    <summary><Icon size={16}/><span>{e.title}</span><small>{members.find(m=>m.id===e.owner_id)?.display_name} · {mail?'信':plan?e.done?'已赴约':'约定':'日记'}</small></summary>
    <p>{e.content}</p>{e.kind==='diary'&&<VoicePlayer target={{entryId:e.id}}/>}
   </details>
  })}
  {busy&&<p role="status">正在找回那一天…</p>}
  {failed&&<button onClick={()=>retry(v=>v+1)}>加载失败，重新打开</button>}
  {!busy&&!failed&&!photos.length&&!entries.length&&<p>这一天还没有共同回忆。</p>}
 </section>
}

export function MemoryCalendar({open}:{open:(photo:Photo)=>void}){
 const [month,setMonth]=useState(()=>today().slice(0,7)),[selected,setSelected]=useState('')
 const {data,failed,reload}=useDates(month)
 const [year,m]=month.split('-').map(Number)
 const n=new Date(Date.UTC(year,m,0)).getUTCDate(),pad=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7
 function chooseMonth(value:string){if(/^\d{4}-\d\d$/.test(value)){setMonth(value);setSelected('')}}
 function move(by:number){chooseMonth(new Date(Date.UTC(year,m-1+by,1)).toISOString().slice(0,7))}
 const chosen=selected||data?.[0]?.day
 return <section className="memory-calendar">
  <div className="calendar-sheet">
   <div className="calendar-switch"><button aria-label="上个月" onClick={()=>move(-1)}><ChevronLeft/></button>
    <input type="month" value={month} aria-label="回忆月份" onChange={e=>chooseMonth(e.target.value)}/>
    <button aria-label="下个月" onClick={()=>move(1)}><ChevronRight/></button>
    <button onClick={()=>chooseMonth(today().slice(0,7))}>本月</button>
   </div>
   <div className="memory-month">
    {labels.map(s=><small key={s}>{s}</small>)}
    {Array.from({length:pad},(_,i)=><i key={'pad'+i}/>)}
    {Array.from({length:n},(_,i)=>{
     const day=month+'-'+String(i+1).padStart(2,'0'),record=data?.find(r=>r.day===day)
     return <button disabled={!record} key={day} aria-label={day} aria-pressed={chosen===day} onClick={()=>setSelected(day)}>
      {record?.cover_id?<MediaImage photo={{id:record.cover_id}} alt=""/>:record?<BookHeart size={17}/>:null}<span>{i+1}</span>
     </button>
    })}
   </div>
   <p>按拍摄日期查看照片，也能翻到当天的共享日记、信和约定。</p>
  </div>
  {failed?<button onClick={reload}>日历暂时打不开，点此重试</button>:chosen?<DayMemories key={chosen} day={chosen} open={open}/>:<p>{data?'这个月还没有共同回忆。':'正在翻日历…'}</p>}
 </section>
}

function KeepsakeDialog({name,close,children}:{name:string;close:()=>void;children:ReactNode}){
 const root=useRef<HTMLElement>(null)
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow
  document.body.style.overflow='hidden';root.current?.focus()
  return()=>{document.body.style.overflow=overflow;previous?.focus({preventScroll:true})}
 },[])
 return createPortal(<div className="keepsake-shade" onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <section ref={root} role="dialog" aria-modal="true" aria-label={name} className="keepsake-sheet" tabIndex={-1} onKeyDown={e=>{
   if(e.key==='Escape'){e.stopPropagation();close()}
   if(e.key==='Tab'&&root.current?.contains(e.target as Node)){
    const list=root.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],summary,input,audio[controls]')
    if(e.shiftKey&&(document.activeElement===list[0]||document.activeElement===root.current)){e.preventDefault();list[list.length-1]?.focus()}
    else if(!e.shiftKey&&document.activeElement===list[list.length-1]){e.preventDefault();list[0]?.focus()}
   }
  }}>
   <div className="keepsake-title"><h2>{name}</h2><button aria-label="关闭回顾" onClick={close}><X size={20}/></button></div>
   {children}
  </section>
 </div>,document.body)
}

export function HomeArchive({edit,children}:{edit:(photo:Photo)=>void;children:ReactNode}){
 const {data,failed,reload}=useDates(null)
 const {members}=useContext(HomePeople)
 const [show,setShow]=useState<'past'|'report'>(),[date,setDate]=useState(''),[photo,setPhoto]=useState<Photo>(),[error,setError]=useState('')
 useEffect(()=>{
  let last=today()
  const check=()=>{if(!document.hidden&&last!==today()){last=today();setDate('');reload()}}
  const timer=setInterval(check,60000)
  document.addEventListener('visibilitychange',check)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 },[])
 const past=data?.[0],chosen=date||past?.day
 return <div className="home-archive">
  {past&&<button className="today-preview" onClick={()=>setShow('past')}>
   {past.cover_id?<MediaImage photo={{id:past.cover_id}} alt=""/>:<BookHeart/>}
   <span><strong>那年今日</strong><small>{past.day.replaceAll('-',' / ')} · {past.media_count+past.diary_count+past.letter_count+past.plan_count} 条回忆</small></span>
   <ArrowUpRight size={16}/>
  </button>}
  {failed&&<button onClick={reload}>重新加载那年今日</button>}
  <button className="annual-link" onClick={()=>setShow('report')}><CalendarHeart size={17}/>年度回忆报告<ArrowUpRight size={15}/></button>
  {children}
  {show&&<KeepsakeDialog name={show==='report'?'年度回忆报告':'那年今日'} close={()=>setShow(undefined)}>
   {show==='report'?<YearReport/>:<>
    {data&&data.length>1&&<div className="past-years">{data.map(d=><button key={d.day} aria-pressed={chosen===d.day} onClick={()=>setDate(d.day)}>{d.day.slice(0,4)} 年</button>)}</div>}
    {chosen&&<DayMemories day={chosen} key={chosen} open={setPhoto}/>}
   </>}
  </KeepsakeDialog>}
  {photo&&<MemoryViewer photo={photo} index={0} count={1} playing={false} mine author={members.find(m=>m.id===photo.owner_id)?.display_name||'我们'}
   close={()=>setPhoto(undefined)} move={()=>{}} toggle={()=>{}} edit={()=>{setShow(undefined);setPhoto(undefined);edit(photo)}}
   download={()=>void openSignedDownload(async()=>(await media({action:'read',original:true,ids:[photo.id]})).urls[photo.id]).catch(e=>setError(explain(e)))}/>}
  {error&&<div className="toast" role="alert">{error}<button onClick={()=>setError('')}>关闭</button></div>}
 </div>
}
