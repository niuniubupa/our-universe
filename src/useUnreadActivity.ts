import {useCallback,useEffect,useRef,useState} from 'react'
import {supabase,explain} from './lib'
export type UnreadSection='photos'|'diary'|'plans'|'chat'
export type JournalUpdate={id:string;mail:boolean}
type Snapshot={as_of:string;journal_updates?:JournalUpdate[];photo_updates?:import('./PhotoReplies').PhotoUpdate[];mail_target?:string|null;targets?:Partial<Record<UnreadSection,string>>;counts:Partial<Record<UnreadSection,number>>}
export function useUnreadActivity(owner?:string){
 const [snapshot,setSnapshot]=useState<Snapshot>({as_of:'',counts:{}}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const epoch=useRef(0),serial=useRef(0)
 const refresh=useCallback(async()=>{if(!owner)return;const e=epoch.current,n=++serial.current;try{const r=await supabase.rpc('unread_home_activity');if(r.error)throw r.error;if(e===epoch.current&&n===serial.current){setSnapshot(r.data);setError('')}}catch(reason){if(e===epoch.current&&n===serial.current)setError(/unread_home_activity|home_notifications/.test(explain(reason))?'未读提醒需先同步后台升级。':explain(reason))}},[owner])
 useEffect(()=>{epoch.current++;setBusy(false);setSnapshot({as_of:'',counts:{}});setError('');if(!owner)return;void refresh();const channel=supabase.channel('unread-'+owner).on('postgres_changes',{event:'*',schema:'public',table:'home_notifications',filter:'recipient_id=eq.'+owner},()=>void refresh()).subscribe();const wake=()=>{if(!document.hidden)void refresh()};document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);const timer=setInterval(wake,45000);return()=>{epoch.current++;void supabase.removeChannel(channel);document.removeEventListener('visibilitychange',wake);window.removeEventListener('focus',wake);clearInterval(timer)}},[owner,refresh])
 async function mark(section:UnreadSection,before=snapshot.as_of){if(!owner||!snapshot.as_of||busy)return;const e=epoch.current;setBusy(true);try{const r=await supabase.rpc('read_home_activity',{p_section:section,p_before:before});if(r.error)throw r.error;if(e===epoch.current){await refresh();return true}}catch(reason){if(e===epoch.current)setError(explain(reason));return false}finally{if(e===epoch.current)setBusy(false)}}
 return {journalUpdates:snapshot.journal_updates,photoUpdates:snapshot.photo_updates,mailTarget:snapshot.mail_target,targets:snapshot.targets||{},before:snapshot.as_of,counts:snapshot.counts,error,busy,mark,refresh}
}
