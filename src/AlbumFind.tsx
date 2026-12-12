import {useContext,useEffect,useState} from 'react'
import {MessageCircle,Search} from 'lucide-react'
import {HomePeople,NewReplies,type PhotoUpdate} from './PhotoReplies'
import {MediaImage} from './MediaImage'
import {supabase,type Photo} from './lib'
import {PROVINCES,provinceName} from './provinces'

type Filter={words:string;date:string;province:string;owner:string}
const blank:Filter={words:'',date:'',province:'',owner:''}
const pageSize=24
export function AlbumFind({updates,open}:{updates?:PhotoUpdate[];open:(photo:Photo)=>void}){
 const {members}=useContext(HomePeople)
 const [filter,setFilter]=useState(blank),[search,apply]=useState(blank)
 const [items,setItems]=useState<Photo[]>([]),[more,setMore]=useState(false),[busy,setBusy]=useState(true)
 const [offset,setOffset]=useState(0),[retry,refresh]=useState(0),[error,setError]=useState(false)
 useEffect(()=>{
  setBusy(true);setError(false)
  const request=new AbortController()
  const ids=updates?.slice(offset,offset+pageSize).map(update=>update.id)
  const query=supabase.from('photos').select('*').eq('ready',true).is('deleted_at',null)
  if(ids)query.in('id',ids)
  else {
   if(search.owner)query.eq('owner_id',search.owner)
   if(search.province)query.eq('province_code',search.province)
   if(search.date)query.eq('taken_on',search.date)
   if(search.words.trim()){
    const word=search.words.trim().replaceAll('\\','\\\\').replaceAll('"','\\"').replace(/[%_]/g,m=>'\\'+m)
    query.or('caption.ilike."%'+word+'%",story.ilike."%'+word+'%"')
   }
   query.order('taken_on',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).order('id').range(offset,offset+pageSize)
  }
  void query.abortSignal(request.signal).then(({data,error})=>{
   if(request.signal.aborted)return
   setBusy(false)
   if(error){setError(true);return}
   const rows=(data||[]) as Photo[]
   if(ids)rows.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))
   setMore(updates?updates.length>offset+pageSize:rows.length>pageSize)
   setItems(prev=>[...(offset?prev:[]),...rows.slice(0,pageSize)])
  })
  return()=>request.abort()
 },[offset,search,updates,retry])
 const updateMap=new Map(updates?.map(u=>[u.id,u]))
 return <section className="album-find" aria-label={updates?'本次新增':'搜索相册'}>
  {updates?<p className="album-find-count">这次有 {updates.length} 条回忆更新，切换页面后收起。</p>:
   <form className="album-search-form" onSubmit={event=>{event.preventDefault();setOffset(0);setItems([]);apply({...filter})}}>
    <input type="search" aria-label="搜索照片文字" value={filter.words} placeholder="照片标题、当时的感想" maxLength={80} onChange={e=>setFilter({...filter,words:e.target.value})}/>
    <input type="date" aria-label="拍摄日期" value={filter.date} onChange={e=>setFilter({...filter,date:e.target.value})}/>
    <select aria-label="拍摄省份" value={filter.province} onChange={e=>setFilter({...filter,province:e.target.value})}><option value="">所有省份</option>{PROVINCES.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}</select>
    <select aria-label="上传人" value={filter.owner} onChange={e=>setFilter({...filter,owner:e.target.value})}><option value="">所有人</option>{members.map(m=><option value={m.id} key={m.id}>{m.display_name}</option>)}</select>
    <button className="button"><Search size={16}/>搜索</button>
    <button type="button" onClick={()=>{setFilter(blank);apply({...blank});setOffset(0);setItems([])}}>重置</button>
   </form>}
  <div className="found-grid">{items.map(photo=>{
   const replies=updateMap.get(photo.id)?.replies
   return <article data-unread-id={photo.id} key={photo.id}>
    <button className="found-card" onClick={()=>open(photo)}>
     <MediaImage photo={photo}/><span>{photo.taken_on||'待补日期'} {photo.province_code&&' · '+provinceName(photo.province_code)}</span>
     <strong>{photo.caption||'和你在一起的那天'}</strong>
     {replies?.length?<span><MessageCircle size={14}/> {replies.length} 条新留言</span>:null}
    </button>
    {!!replies?.length&&<NewReplies photoId={photo.id} ids={replies}/>}
   </article>
  })}</div>
  {busy?<p role="status">正在找回忆…</p>:error?<button onClick={()=>refresh(n=>n+1)}>加载失败，点此重试</button>:<>
   {!items.length&&<p>{updates?'这些回忆暂时不可用。':'没有符合条件的回忆。'}</p>}
   {more&&<button className="button secondary" onClick={()=>setOffset(v=>v+pageSize)}>查看更多</button>}
  </>}
 </section>
}
