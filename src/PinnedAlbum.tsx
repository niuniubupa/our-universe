import {PinnedDate} from './PinnedDate'
import {useEffect,useRef,useState} from 'react'
import {Pin,PinOff,ArrowRight} from 'lucide-react'
import {supabase,explain,type Photo} from './lib'
import {MediaImage} from './MediaImage'
import {LoadMore} from './MediaWindow'
import './pinned-album.css'
import {CharacterAvatar} from './CharacterAvatar'
import {groupPhotosByDate} from './photo-groups'
import type {Member} from './lib'

export function PinnedAlbum({ownerId,refresh,open,all,remove,member}:{member:(id:string)=>Member|undefined;ownerId:string;refresh:number;open:(p:Photo)=>void;all:()=>void;remove:(p:Photo)=>void}){
 const [items,setItems]=useState<Photo[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[hasMore,setHasMore]=useState(true)
 const state=useRef({offset:0,busy:false,epoch:0})
 async function more(reset=false){
  const s=state.current;if(s.busy)return;s.busy=true;setLoading(true);setError('')
  try{const r=await supabase.from('photos').select('*').eq('ready',true).is('deleted_at',null).not('pinned_at','is',null).order('taken_on',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).order('id').range(s.offset,s.offset+23)
   if(r.error)throw r.error;if(state.current!==s)return
   const rows=r.data as Photo[];s.offset+=rows.length;setItems(old=>reset?rows:[...old,...rows]);setHasMore(rows.length===24)
  }catch(e){if(state.current===s)setError(/pinned_at/.test(explain(e))?'置顶功能需要先完成后台升级（019_album_pins.sql）。':explain(e))}finally{if(state.current===s){s.busy=false;setLoading(false)}}
 }
 useEffect(()=>{state.current={offset:0,busy:false,epoch:state.current.epoch+1};setItems([]);setHasMore(true);void more(true);return()=>{state.current={offset:0,busy:false,epoch:state.current.epoch+1}}},[ownerId,refresh])
 return <section className="pinned-album" aria-label="置顶回忆"><header className="pinned-intro"><span><Pin size={17}/> 留在最前面的喜欢</span><p>那些想一打开，就看见的瞬间。</p></header><div className="pinned-days">{groupPhotosByDate(items).map(({date,items:dayItems})=><section className="pinned-day" key={date||'undated'} aria-label={date||'待补日期'}><PinnedDate date={date} count={dayItems.length}/><div className="pinned-grid">{dayItems.map(({photo:p,index:i})=><article className="pinned-print" key={p.id}><button className="pinned-photo" onClick={()=>open(p)}><MediaImage photo={p} eager={i<2}/>{p.content_type?.startsWith('video/')&&<span className="pinned-video-badge">▶ 视频</span>}</button><footer><div><div className="pinned-author"><CharacterAvatar member={member(p.owner_id)}/><span>{member(p.owner_id)?.display_name||'小家成员'}<small>发布的回忆</small></span></div><h2>{p.caption||'想记住的这一刻'}</h2>{p.story&&<p>{p.story}</p>}</div><button aria-label={'取消置顶：'+(p.caption||'这张照片')} onClick={()=>remove(p)}><PinOff size={16}/></button></footer></article>)}</div></section>)}</div>{!loading&&!error&&!items.length&&<div className="pinned-empty"><Pin size={30}/><h2>把喜欢的瞬间，留在这里</h2><p>在全部照片中点击“置顶”，它就会出现在这里。</p><button className="button" onClick={all}>去挑选照片 <ArrowRight size={16}/></button></div>}<LoadMore auto more={()=>more()} loading={loading} error={error} hasMore={hasMore}/></section>
}
