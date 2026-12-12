import {createContext,useContext,useEffect,useRef,useState} from 'react'
import {Heart,MessageCircle,Mic,Send,Trash2} from 'lucide-react'
import {CharacterAvatar} from './CharacterAvatar'
import {explain,supabase,type Member} from './lib'
import {VoiceEditor,VoicePlayer} from './VoiceNotes'
import {saveVoice,type VoiceDraft} from './voice'
import {shanghaiCalendarDate} from './calendar-date'

export const HomePeople=createContext<{userId:string;members:Member[]}>({userId:'',members:[]})
const reactions={love:'喜欢',hug:'抱抱',kiss:'亲亲'}
type Reaction=keyof typeof reactions
type Reply={id:string;owner_id:string;body:string;reaction:Reaction|null;created_at:string;has_voice:boolean}
const fields='id,owner_id,body,reaction,created_at,has_voice'
const pageSize=12

function ReplyRow({reply:r,remove}:{reply:Reply;remove?:()=>void}){
 const {members,userId}=useContext(HomePeople)
 const member=members.find(m=>m.id===r.owner_id)
 return <article className="keepsake-reply">
  <CharacterAvatar member={member}/>
  <div><div className="reply-byline"><strong>{member?.display_name}</strong>
   <time dateTime={r.created_at}>{shanghaiCalendarDate(r.created_at).slice(5).replace('-',' / ')} · {new Date(r.created_at).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit'})}</time>
   {remove&&r.owner_id===userId&&<button type="button" aria-label="删除我的留言" onClick={remove}><Trash2 size={14}/></button>}</div>
   {r.reaction&&<span className="reply-reaction"><Heart size={14} fill="currentColor"/>{reactions[r.reaction]}</span>}
   {r.body&&<p>{r.body}</p>}
   {r.has_voice&&<VoicePlayer target={{replyId:r.id}}/>}
  </div>
 </article>
}

export function PhotoReplies({photoId,guard}:{photoId:string;guard:React.MutableRefObject<()=>boolean>}){
 const [rows,setRows]=useState<Reply[]>([]),[limit,setLimit]=useState(pageSize),[version,reload]=useState(0)
 const [loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[error,setError]=useState('')
 const [text,setText]=useState(''),[voice,setVoice]=useState<VoiceDraft|null>(),[microphone,setMicrophone]=useState(false)
 const [reaction,setReaction]=useState<Reaction|null>(null),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false)
 const draftId=useRef(''),alive=useRef(true)
 useEffect(()=>{
  alive.current=true
  const refresh=()=>{if(!document.hidden)reload(n=>n+1)}
  const channel=supabase.channel('replies-'+photoId).on('postgres_changes',{event:'*',schema:'public',table:'photo_replies',filter:'photo_id=eq.'+photoId},refresh).subscribe()
  window.addEventListener('focus',refresh)
  const interval=setInterval(refresh,45000)
  return()=>{alive.current=false;void supabase.removeChannel(channel);window.removeEventListener('focus',refresh);clearInterval(interval)}
 },[photoId])
 useEffect(()=>{
  const controller=new AbortController()
  setLoading(true)
  void supabase.from('photo_replies').select(fields).eq('photo_id',photoId).eq('published',true).is('deleted_at',null)
    .order('created_at',{ascending:false}).order('id').limit(limit+1).abortSignal(controller.signal).then(r=>{
     if(controller.signal.aborted)return
     setLoading(false);setFailed(Boolean(r.error));if(r.data)setRows(r.data as Reply[])
    })
  return()=>controller.abort()
 },[photoId,limit,version])
 const dirty=!!(text.trim()||voice||reaction)
 useEffect(()=>{
  guard.current=()=>{
   if(busy||recording){setError(recording?'请先停止录音。':'正在保存，请稍等。');return false}
   return !dirty||window.confirm('这条留言还没有发送，确定离开吗？')
  }
  return()=>{guard.current=()=>true}
 },[dirty,busy,recording,guard])
 async function send(){
  if(!dirty||busy||recording)return
  setError('');setBusy(true)
  try{
   const id=draftId.current||=crypto.randomUUID()
   const r=await supabase.rpc('leave_photo_reply',{p_photo:photoId,p_id:id,p_body:text.trim(),p_voice:Boolean(voice),p_reaction:reaction})
   if(r.error)throw r.error
   if(voice)await saveVoice({replyId:id},voice)
   if(!alive.current)return
   draftId.current='';setText('');setVoice(undefined);setReaction(null);setMicrophone(false);reload(n=>n+1)
  }catch(reason){setError(explain(reason)+'。留言仍在这里，可以重试。')}finally{setBusy(false)}
 }
 async function remove(id:string){
  if(busy||recording||!window.confirm('删除自己的这条留言和附带的录音？'))return
  setBusy(true);setError('')
  try{const r=await supabase.rpc('remove_photo_reply',{p_id:id});if(r.error)throw r.error;reload(n=>n+1)}
  catch(reason){setError(explain(reason))}finally{setBusy(false)}
 }
 return <section className="photo-replies" aria-label="双人留言">
  <h3><MessageCircle size={17}/>我们的留言</h3>
  <form onSubmit={event=>{event.preventDefault();void send()}}>
   <div className="reply-compose">
    <textarea rows={2} placeholder="也说说你记得的这一刻…" aria-label="照片留言" maxLength={2000} value={text} disabled={busy} onChange={e=>setText(e.target.value)}/>
    <div className="reply-tools">
     {(Object.keys(reactions) as Reaction[]).map(key=><button type="button" key={key} disabled={busy} aria-pressed={reaction===key} onClick={()=>setReaction(reaction===key?null:key)}>{reactions[key]}</button>)}
     <button type="button" disabled={busy||recording} aria-expanded={microphone} aria-label="为留言录音" onClick={()=>setMicrophone(v=>!v)}><Mic size={16}/></button>
     <button className="reply-send" aria-label="发送留言" disabled={busy||recording||!dirty}><Send size={16}/></button>
    </div>
   </div>
   {microphone&&<VoiceEditor disabled={busy} onRecording={setRecording} value={voice} onChange={next=>{draftId.current='';setVoice(next||undefined)}}/>}
   {!microphone&&voice&&<small>已附上录音</small>}
   {error&&<p role="alert">{error}</p>}
  </form>
  {failed&&<button onClick={()=>reload(n=>n+1)}>留言暂时没加载好，点此重试</button>}
  {rows.slice(0,limit).map(r=><ReplyRow key={r.id} reply={r} remove={()=>void remove(r.id)}/>)}
  {rows.length>limit&&<button disabled={loading} onClick={()=>setLimit(v=>v+pageSize)}>更早的留言</button>}
 </section>
}

export type PhotoUpdate={id:string;replies:string[]}
export function NewReplies({photoId,ids}:{photoId:string;ids:string[]}){
 const [rows,setRows]=useState<Reply[]>(),[failed,setFailed]=useState(false)
 useEffect(()=>{
  let live=true
  void supabase.from('photo_replies').select(fields).eq('photo_id',photoId).eq('published',true)
   .in('id',ids.slice(-10)).order('created_at').then(({data,error})=>{if(live){setFailed(Boolean(error));setRows(data||[])}})
  return()=>{live=false}
 },[photoId,ids])
 return <div className="reply-update">
  {failed?'点开照片查看留言':!rows?'正在读留言…':rows.map(r=><ReplyRow key={r.id} reply={r}/>)}
  {ids.length>10&&<small>点开照片查看完整留言</small>}
 </div>
}
