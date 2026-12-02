import {VoiceEditor} from './VoiceNotes'
import type {VoiceDraft} from './voice'
import type {Entry} from './lib'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Heart, LockKeyhole, X } from 'lucide-react'

export function DiaryComposer({ busy, close, save, initial }: { busy: boolean; close: () => void; initial?:Entry|null; save: (event: FormEvent<HTMLFormElement>, voice?:VoiceDraft|null) => Promise<void> }) {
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
      const elements=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled)') || [])
      if(e.shiftKey && document.activeElement===elements[0]) { e.preventDefault(); elements.at(-1)?.focus() }
      if(!e.shiftKey && document.activeElement===elements.at(-1)) { e.preventDefault(); elements[0]?.focus() }
    }
  }}>
    <header className="diary-composer-header"><div><span className="eyebrow">A LETTER TO OUR ORDINARY DAYS</span><h2 id="diary-composer-title">把今天，慢慢写下来。</h2></div><button type="button" aria-label="关闭日记" disabled={busy} onClick={dismiss}><X size={23}/></button></header>
    <form onSubmit={event=>{if(recording){event.preventDefault();return}void save(event,voice)}} className="diary-writing-form"><input type="hidden" name="id" value={id}/>
      <div className="diary-writing-area"><label className="diary-title-label">日记标题<input ref={titleInput} name="title" maxLength={100} required={!voice && !(hasExistingVoice && voice!==null)} value={title} disabled={busy} onChange={e => setTitle(e.target.value)} placeholder="今天，最想记住的事"/></label><label className="diary-body-label">想写下的话<textarea name="content" rows={16} maxLength={20000} required={!voice && !(hasExistingVoice && voice!==null)} value={content} disabled={busy} onChange={e => setContent(e.target.value)} placeholder={'亲爱的你：\n\n今天有什么小事，让你想多记住一会儿？\n慢慢写，一句心情，或者一封长长的信，都可以。'}/></label><VoiceEditor value={voice} onChange={setVoice} target={initial?{entryId:initial.id}:undefined} disabled={busy} onRecording={setRecording} onExisting={setHasExistingVoice}/></div>
      <footer className="diary-composer-footer"><label className="check-label"><input name="private" type="checkbox" checked={privateEntry} disabled={busy} onChange={e => setPrivate(e.target.checked)}/>{privateEntry ? <LockKeyhole size={15}/> : <Heart size={15}/>}<span>仅自己可见</span></label><span className="diary-word-count" aria-live="polite">{content.length.toLocaleString()} / 20,000 字</span><button className="button" disabled={busy||recording}>{busy ? '正在收藏…' : '收藏这篇日记'}</button></footer>
    </form>
  </section></div>
}
