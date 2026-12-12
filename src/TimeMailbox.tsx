import {useEffect,useState} from 'react'
import {Clock3,LockKeyhole,MailOpen,PenLine,Undo2} from 'lucide-react'
import {explain,supabase} from './lib'
import {shanghaiCalendarDate} from './calendar-date'

type Envelope={id:string;owner_id:string;open_on:string;created_at:string;can_open:boolean}
export function LetterBody({id}:{id:string}){
 const [letter,setLetter]=useState<{title:string;body:string}>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{
  const request=new AbortController()
  setFailed(false)
  void supabase.from('time_letters').select('title,body').eq('id',id).abortSignal(request.signal).single().then(r=>{
   if(!request.signal.aborted){setLetter(r.data||undefined);setFailed(Boolean(r.error))}
  })
  return()=>request.abort()
 },[id,retry])
 if(failed)return <button onClick={()=>setRetry(n=>n+1)}>暂时无法拆信，点此重试</button>
 return letter?<div className="mail-writing"><h3>{letter.title}</h3><p>{letter.body}</p></div>:<p>正在拆信…</p>
}

export function TimeMailbox({userId,author,write}:{userId:string;author:(id:string)=>string;write:()=>void}){
 const [mail,setMail]=useState<Envelope[]>(),[version,refresh]=useState(0),[error,setError]=useState('')
 const [opened,setOpened]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>{
  const controller=new AbortController()
  void supabase.rpc('time_mailbox').abortSignal(controller.signal).then(r=>{
   if(controller.signal.aborted)return
   if(r.error){setError('时光信箱暂时打不开。');return}
   setMail(r.data||[]);setError('')
  })
  return()=>controller.abort()
 },[version])
 useEffect(()=>{
  const check=()=>{if(!document.hidden)refresh(n=>n+1)}
  const timer=setInterval(check,45000)
  window.addEventListener('time-letter-sealed',check)
  document.addEventListener('visibilitychange',check)
  return()=>{clearInterval(timer);window.removeEventListener('time-letter-sealed',check);document.removeEventListener('visibilitychange',check)}
 },[])
 async function recall(id:string){
  if(busy||!window.confirm('撤回会永久删除这封未拆的信，确定撤回吗？'))return
  setBusy(true)
  try{const r=await supabase.rpc('recall_time_letter',{p_id:id});if(r.error)throw r.error;refresh(n=>n+1)}
  catch(reason){setError(explain(reason))}finally{setBusy(false)}
 }
 return <section className="time-mailbox" aria-label="时光信箱">
  <div className="time-intro"><div><h2>时光信箱</h2><p>约定那天的北京时间零点，我们就能一起拆信。</p></div>
   <button className="button" onClick={write}><PenLine size={16}/>寄给未来</button></div>
  {error&&<p role="alert">{error}<button onClick={()=>refresh(n=>n+1)}>刷新信箱</button></p>}
  {!mail&&!error&&<p role="status">正在取信…</p>}
  {mail?.length===0&&<div className="mail-empty"><div className="sealed-envelope"><Clock3/></div><p>给未来的我们，留一封今天的信。</p></div>}
  {mail?.map(item=><article key={item.id} data-unread-id={item.id} className={'mail-piece'+(item.can_open?' mail-delivered':'')}>
   <div className="mail-face">
    <div className="sealed-envelope">{item.can_open?<MailOpen/>:<LockKeyhole/>}</div>
    <div className="mail-address"><small>{author(item.owner_id)} · {shanghaiCalendarDate(item.created_at)} 寄出</small>
     <h3><time>{item.open_on.replaceAll('-',' / ')}</time></h3><small>{item.can_open?'已送达，可以拆信了':'等这一天再拆开'}</small></div>
    {item.can_open?<button className="button secondary" aria-expanded={opened===item.id} onClick={()=>setOpened(opened===item.id?'':item.id)}>{opened===item.id?'合上':'拆信'}</button>:
     item.owner_id===userId?<button className="mail-recall" disabled={busy} onClick={()=>void recall(item.id)}><Undo2 size={15}/>撤回</button>:<Clock3 size={18}/>}
   </div>
   {item.can_open&&opened===item.id&&<LetterBody id={item.id}/>}
  </article>)}
 </section>
}
