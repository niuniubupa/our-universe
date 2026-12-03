import {shanghaiCalendarDate} from './calendar-date'
import {VoiceEditor} from './VoiceNotes'
import type {VoiceDraft} from './voice'
import {today,type Entry} from './lib'
import {journalTextLimit} from './journal-content'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Heart, LockKeyhole, X } from 'lucide-react'

export function DiaryComposer({ busy, close, save, initial,initialType='diary' }: { initialType?:'diary'|'letter';busy: boolean; close: () => void; initial?:Entry|null; save: (event: FormEvent<HTMLFormElement>, voice?:VoiceDraft|null) => Promise<void> }) {
  const [journalType,setJournalType]=useState(initial?.journal_type||initialType)
  const [date,setDate]=useState(initial?.event_date||(initial?shanghaiCalendarDate(initial.created_at):'')||today())
  const [title,setTitle] = useState(initial?.title || '')
  const [content,setContent] = useState(initial?.content || '')
  const [privateEntry,setPrivate] = useState(initial?.private || false)
  const [voice,setVoice]=useState<VoiceDraft|null|undefined>()
  const [recording,setRecording]=useState(false)
  const [hasExistingVoice,setHasExistingVoice]=useState(false)
  const [id]=useState(()=>initial?.id || crypto.randomUUID())
  const panel = useRef<HTMLElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'; titleInput.current?.focus()
    return () => { document.body.style.overflow = overflow; previous?.focus() }
  }, [])
  function dismiss() {
    if (busy) return
    if ((title.trim() || content.trim() || voice || recording) && !window.confirm('这篇日记还没有保存，确定关闭吗？')) return
    close()
  }
  return <div className="modal-backdrop diary-backdrop" onClick={dismiss}><section ref={panel} className="diary-composer" role="dialog" aria-modal="true" aria-labelledby="diary-composer-title" onClick={e => e.stopPropagation()} onKeyDown={e => {
    if(e.key==='Escape') { e.stopPropagation(); dismiss() }
    if(e.key==='Tab') {
      const elements=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)') || [])
      if(e.shiftKey && document.activeElement===elements[0]) { e.preventDefault(); elements.at(-1)?.focus() }
      if(!e.shiftKey && document.activeElement===elements.at(-1)) { e.preventDefault(); elements[0]?.focus() }
    }
  }}>
    <header className="diary-composer-header"><div><span className="eyebrow">A LETTER TO OUR ORDINARY DAYS</span><h2 id="diary-composer-title">{journalType==='letter'?'有些话，想写给你。':'把今天，慢慢写下来。'}</h2></div><button type="button" aria-label="关闭日记" disabled={busy} onClick={dismiss}><X size={23}/></button></header>
    <form onSubmit={event=>{if(recording){event.preventDefault();return}void save(event,voice)}} className="diary-writing-form"><input type="hidden" name="id" value={id}/>
      <div className="diary-writing-area"><div className="journal-composer-meta"><label>这次想写<select name="journal_type" value={journalType} disabled={busy} onChange={e=>setJournalType(e.target.value as 'diary'|'letter')}><option value="diary">一篇日记</option><option value="letter">一封信</option></select></label><label>回忆的日期<input type="date" name="date" required value={date} disabled={busy} onChange={e=>setDate(e.target.value)}/></label></div><label className="diary-title-label">{journalType==='letter'?'信件标题':'日记标题'}<input ref={titleInput} name="title" maxLength={100} required={!voice && !(hasExistingVoice && voice!==null)} value={title} disabled={busy} onChange={e => setTitle(e.target.value)} placeholder="今天，最想记住的事"/></label><label className="diary-body-label">想写下的话<textarea name="content" rows={16} maxLength={journalTextLimit} required={!voice && !(hasExistingVoice && voice!==null)} value={content} disabled={busy} onChange={e => setContent(e.target.value)} placeholder={'亲爱的你：\n\n今天有什么小事，让你想多记住一会儿？\n慢慢写，一句心情，或者一封长长的信，都可以。'}/></label><VoiceEditor value={voice} onChange={setVoice} target={initial?{entryId:initial.id}:undefined} disabled={busy} onRecording={setRecording} onExisting={setHasExistingVoice}/></div>
      <footer className="diary-composer-footer"><label className="check-label"><input name="private" type="checkbox" checked={privateEntry} disabled={busy} onChange={e => setPrivate(e.target.checked)}/>{privateEntry ? <LockKeyhole size={15}/> : <Heart size={15}/>}<span>仅自己可见</span></label><span className="diary-word-count" aria-live="polite">{content.length.toLocaleString()} / {journalTextLimit.toLocaleString()} 字</span><button className="button" disabled={busy||recording}>{busy ? '正在收藏…' : journalType==='letter'?'收藏这封信':'收藏这篇日记'}</button></footer>
    </form>
  </section></div>
}
