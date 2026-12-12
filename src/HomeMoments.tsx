import {useContext,useEffect,useState,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {CakeSlice,Camera,Heart,Umbrella} from 'lucide-react'
import {HomePeople} from './PhotoReplies'
import {usePreferences} from './RomanceDecor'
import {supabase,type Entry} from './lib'
import {shanghaiCalendarDate} from './calendar-date'
import {occasions} from './home-occasions'

type Welcome={hug:string|null;last_photo:string|null}
function sprites(file:string){return {backgroundImage:'url("'+import.meta.env.BASE_URL+'assets/'+file+'.png")'}}
export function HomeMoments({entries,startDate,upload}:{entries:Entry[];startDate:string;upload:()=>void}){
 const {userId,members}=useContext(HomePeople)
 const partner=members.find(member=>member.id!==userId)
 const [prefs]=usePreferences()
 const [state,setState]=useState<'idle'|'busy'|'sent'|'error'>('idle')
 const [pending,setPending]=useState<Welcome>(),[visible,setVisible]=useState(!document.hidden)
 const [now,setNow]=useState(()=>new Date())
 const [greeting,setGreeting]=useState('')
 const day=shanghaiCalendarDate(now.toISOString())
 const {birthday,anniversary}=occasions(day,startDate,entries)
 const awake=prefs.visible&&visible,night=now.getHours()>=19||now.getHours()<5
 const camera=awake&&prefs.camera&&pending?.last_photo&&now.getTime()-Date.parse(pending.last_photo)>30*86400000
 useEffect(()=>{
  const update=()=>{setVisible(!document.hidden);if(!document.hidden)setNow(new Date())}
  document.addEventListener('visibilitychange',update)
  const timer=setInterval(update,60000)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
 },[])
 useEffect(()=>{
  if(!visible||!partner){setPending(undefined);return}
  const controller=new AbortController()
  void supabase.rpc('home_surprises').abortSignal(controller.signal).then(r=>{
   if(!controller.signal.aborted&&r.data)setPending(r.data)
  })
  return()=>controller.abort()
 },[userId,partner?.id,visible,day])
 useEffect(()=>{
  if(!visible||!partner||!pending)return
  const key='our-universe:occasion:'+userId
  const special=prefs.visible&&((birthday&&prefs.birthday)||(anniversary&&prefs.anniversary))
  let seen=false
  try{seen=localStorage.getItem(key)===day}catch{}
  const dateGreeting=special&&!seen
  if(!pending.hug&&!dateGreeting)return
  const message=[pending.hug?partner.display_name+' 给你留了一个拥抱':'',
   dateGreeting?(birthday&&prefs.birthday?'生日快乐，愿你每天都开心':'我们的纪念日快乐'):''].filter(Boolean).join(' · ')
  setGreeting(message)
  const ack=setTimeout(()=>{
   if(document.hidden||document.querySelector('[aria-modal="true"]'))return
   if(pending.hug)void supabase.rpc('receive_home_hug',{p_id:pending.hug}).then(()=>{})
   if(dateGreeting)try{localStorage.setItem(key,day)}catch{}
  },1000)
  const timer=setTimeout(()=>setGreeting(''),5600)
  return()=>{clearTimeout(ack);clearTimeout(timer);setGreeting('')}
 },[pending,partner?.id,visible,day,birthday,anniversary,userId])
 useEffect(()=>{
  if(state!=='sent')return
  const timer=setTimeout(()=>setState('idle'),4000)
  return()=>clearTimeout(timer)
 },[state])
 async function send(){
  if(!partner||state==='busy'||state==='sent')return
  setState('busy')
  try{const result=await supabase.rpc('send_home_hug');setState(result.error?'error':'sent')}
  catch{setState('error')}
 }
 if(!partner)return null
 return <>
  <button className="send-hug" title="对方下次回到首页时会收到拥抱" disabled={state==='busy'||state==='sent'} onClick={()=>void send()} aria-live="polite">
   <Heart size={16} fill={state==='sent'?'currentColor':'none'}/>
   {state==='sent'?'拥抱已送出':state==='busy'?'正在送去…':state==='error'?'没送到，点此重试':'想你了，抱抱你'}
  </button>
  {camera&&<button className="cat-camera" onClick={upload}><span style={sprites('romance-stickers')}><Camera size={17}/></span>要不要添张新照片？</button>}
  {awake&&prefs.motion&&(prefs.rain||prefs.night&&night)&&createPortal(
   <div className={'evening-lights'+(prefs.rain?' rain-night':'')} aria-hidden="true">
    {prefs.rain&&<Umbrella/>}
    {Array.from({length:prefs.rain?18:10},(_,i)=><i key={i} style={{'--pos':i,top:(i*43%85+9)+'%',left:(i*31%96+2)+'%'} as CSSProperties}/>)}
   </div>,document.body)}
  {greeting&&createPortal(<div role="status" className={'welcome-hug'+(prefs.motion?' hug-motion':'')}>
   {prefs.visible&&<div className="welcome-characters" style={sprites('romance-motion-v2')}>
    {birthday&&prefs.birthday&&<CakeSlice/>}
    {anniversary&&prefs.anniversary&&<><i/><i/></>}
   </div>}
   <span>{greeting}</span>
  </div>,document.body)}
 </>
}
