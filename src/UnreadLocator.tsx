import {useEffect,useRef,useState} from 'react'
export type UnreadAnchor={journalUpdates?:import('./useUnreadActivity').JournalUpdate[];photoUpdates?:import('./PhotoReplies').PhotoUpdate[];mailTarget?:string|null;id:string;section:string;before:string}
export function UnreadLocator({anchor,read}:{anchor:UnreadAnchor;read:()=>Promise<boolean|void>}){
 const [found,setFound]=useState(false),[seen,setSeen]=useState(false)
 const reading=useRef(false),latestRead=useRef(read);latestRead.current=read
 useEffect(()=>{
  let alive=true,located=false,completed=false,timer:ReturnType<typeof setTimeout>|undefined
  const selector=`[data-unread-id="${anchor.id}"]`
  const locate=()=>{
   if(!alive||completed)return;const element=document.querySelector<HTMLElement>(selector);if(!element)return
   if(!located){located=true;element.closest('details')?.setAttribute('open','');element.dataset.unreadLocation='true';element.scrollIntoView({block:'center',behavior:'instant'});setFound(true)}
   const rect=element.getBoundingClientRect(),visible=!document.hidden&&rect.bottom>100&&rect.top<innerHeight-90
   if(visible&&!completed&&!reading.current){reading.current=true;timer=setTimeout(()=>{const r=element.getBoundingClientRect();if(!alive||!element.isConnected||document.hidden||r.bottom<=100||r.top>=innerHeight-90){reading.current=false;return}void latestRead.current().then(ok=>{if(alive&&ok!==false){completed=true;setSeen(true)}}).finally(()=>{reading.current=false})},1000)}
  }
  const observer=new MutationObserver(locate);observer.observe(document.body,{childList:true,subtree:true});const interval=setInterval(locate,500);locate()
  return()=>{alive=false;clearInterval(interval);clearTimeout(timer);observer.disconnect();document.querySelectorAll('[data-unread-location]').forEach(e=>e.removeAttribute('data-unread-location'))}
 },[anchor.id])
 return <div className="unread-notice" role="status">{found?(seen?'已定位到上次未读的位置':'以下是你还没看过的更新'):'正在定位未读内容…'}</div>
}
