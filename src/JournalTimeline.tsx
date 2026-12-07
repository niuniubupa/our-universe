import {Feather,LockKeyhole,Mail,Trash2} from 'lucide-react'
import type {Entry} from './lib'
import {VoicePlayer} from './VoiceNotes'
import {shanghaiCalendarDate} from './calendar-date'
import {decodeJournalEntry} from './journal-content'
import './journal-timeline.css'

export function JournalTimeline({entries,kind,query,userId,busy,author,edit,archive}:{entries:Entry[];kind:'diary'|'letter';query:string;userId:string;busy:boolean;author:(id:string)=>string;edit:(e:Entry)=>void;archive:(e:Entry)=>void}){
 const records=entries.filter(e=>e.kind==='diary').map(decodeJournalEntry).filter(e=>(e.journal_type||'diary')===kind&&(!e.private||e.owner_id===userId)).filter(e=>`${e.title} ${e.content} ${e.event_date||shanghaiCalendarDate(e.created_at)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>(b.event_date||shanghaiCalendarDate(b.created_at)).localeCompare(a.event_date||shanghaiCalendarDate(a.created_at))||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id))
 const groups=new Map<string,Entry[]>()
 for(const e of records){const date=e.event_date||shanghaiCalendarDate(e.created_at);groups.set(date,[...(groups.get(date)||[]),e])}
 return <section className="journal-timeline" aria-label={kind==='letter'?'按日期排列的信件':'按日期排列的日记'}>{[...groups].map(([date,items])=><section className="journal-timeline-day" key={date}><header className="journal-timeline-date"><time dateTime={date}><strong>{date.slice(8,10)}</strong><span>{date.slice(0,4)} / {date.slice(5,7)}</span></time><span>{items.length} {kind==='letter'?'封信':'篇日记'}</span></header><div className="journal-timeline-records">{items.map(entry=><article data-unread-id={entry.id} className={'journal-timeline-entry timeline-'+kind} key={entry.id}><header><span>{kind==='letter'?<Mail size={16}/>:<Feather size={16}/>} {author(entry.owner_id)}{entry.private&&<><LockKeyhole size={13}/>仅自己可见</>}</span><h2>{entry.title}</h2></header><p className="journal-timeline-text">{entry.content}</p><VoicePlayer target={{entryId:entry.id}}/>{entry.owner_id===userId&&<div className="journal-timeline-actions"><button disabled={busy} onClick={()=>edit(entry)}><Feather size={14}/>编辑{kind==='letter'?'信件':'日记'}</button><button disabled={busy} onClick={()=>{if(window.confirm('将这篇记录移入回收站？'))archive(entry)}}><Trash2 size={14}/>移入回收站</button></div>}</article>)}</div></section>)}{!records.length&&<div className="journal-timeline-empty">{query.trim()?'没有找到相应的记录。':kind==='letter'?'还没有信件，写下第一封想念吧。':'还没有日记，记下今天的心情吧。'}</div>}</section>
}
