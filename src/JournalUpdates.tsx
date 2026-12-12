import {useEffect,useState} from 'react'
import {BookHeart,Mail} from 'lucide-react'
import {decodeJournalEntry} from './journal-content'
import {supabase,type Entry} from './lib'
import {LetterBody} from './TimeMailbox'
import type {JournalUpdate} from './useUnreadActivity'
import {VoicePlayer} from './VoiceNotes'

// Keep the same visit snapshot as the album. Mixed updates stay together even
// after the section marker is acknowledged and its count disappears.
function Writing({id,entry,author}:{id:string;entry?:Entry;author:(id:string)=>string}){
 const [extra,setExtra]=useState<Entry>(),[failed,setFailed]=useState(false),[version,retry]=useState(0)
 useEffect(()=>{
  if(entry)return
  const request=new AbortController()
  void supabase.from('entries').select('*').eq('id',id).eq('kind','diary').eq('private',false)
   .is('deleted_at',null).abortSignal(request.signal).single().then(r=>{
    if(request.signal.aborted)return
    setFailed(!!r.error)
    if(r.data)setExtra(decodeJournalEntry(r.data))
   })
  return()=>request.abort()
 },[id,entry,version])
 const record=entry||extra
 if(!record||record.private)return failed||record?.private?<button onClick={()=>retry(n=>n+1)}>暂时无法阅读，点此重试</button>:<p>正在读取…</p>
 return <>
  <small>{author(record.owner_id)} · {record.journal_type==='letter'?'信件':'日记'}</small>
  <h3>{record.title}</h3><p>{record.content}</p>
  <VoicePlayer target={{entryId:id}}/>
 </>
}

export function JournalUpdates({updates,entries,author}:{updates:JournalUpdate[];entries:Entry[];author:(id:string)=>string}){
 const [limit,setLimit]=useState(12)
 const rows=new Map(entries.map(e=>[e.id,e]))
 return <section aria-label="这次新增的日记和信" className="journal-updates">
  {updates.slice(0,limit).map(item=><article data-unread-id={item.id} key={item.id}>
   {item.mail?<details><summary><Mail size={17}/>时光信到了，点此拆开</summary><LetterBody id={item.id}/></details>:
    <><BookHeart size={17}/><Writing id={item.id} entry={rows.get(item.id)} author={author}/></>}
  </article>)}
  {updates.length>limit&&<button className="button secondary" onClick={()=>setLimit(v=>v+12)}>继续查看新增</button>}
 </section>
}
