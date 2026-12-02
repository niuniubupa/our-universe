import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarHeart, Check, ChevronRight, Plus, X } from 'lucide-react'
import { daysBetween, today, type Entry } from './lib'

export function PlanList({ entries, busy, open, add, toggle, archive }: { entries: Entry[]; busy: boolean; open: (e: Entry) => void; add: () => void; toggle: (e: Entry) => void; archive: (e: Entry) => void }) {
  const sorted = [...entries].sort((a,b) => Number(a.done)-Number(b.done) || (a.event_date || '9999').localeCompare(b.event_date || '9999') || b.created_at.localeCompare(a.created_at))
  return <section className="panel unified-plans"><div className="section-heading"><h2>我们的计划与约定</h2><button className="button" onClick={add}><Plus size={17}/> 新建约定</button></div>{sorted.map(e => <article className={'plan-row '+(e.done?'plan-complete':'')} key={e.id}><CalendarHeart className="plan-calendar" size={24}/><button className="plan-open" onClick={() => open(e)}><strong>{e.title}</strong><span className="plan-date">{e.event_date || '日期待定'}{e.kind==='anniversary' && ' · 纪念日'}</span>{e.content && <p>{e.content}</p>}</button><span className="plan-countdown">{e.done ? '已完成' : !e.event_date ? '慢慢期待' : daysBetween(today(),e.event_date) >= 0 ? `还有 ${daysBetween(today(),e.event_date)} 天` : '日期已过'}</span><button className={'plan-check '+(e.done?'checked':'')} aria-label={e.done?'标记未完成':'标记完成'} title={e.done?'标记未完成':'标记完成'} disabled={busy} onClick={() => toggle(e)}>{e.done && <Check size={15}/>}</button><button className="plan-detail" aria-label="打开约定" onClick={() => open(e)}><ChevronRight size={17}/></button>{<button className="plan-remove" aria-label="移入回收站" disabled={busy} onClick={() => archive(e)}><X size={16}/></button>}</article>)}{!sorted.length && <div className="empty"><CalendarHeart/><h3>把我们的下一次，写在这里。</h3><p>纪念日、旅行、跨年，或是一件想一起完成的小事。</p><button className="button" onClick={add}>写下第一个约定</button></div>}</section>
}

export function PlanComposer({ entry, kind, canEdit, busy, close, save }: { entry: Entry | null; kind: 'wish' | 'anniversary'; canEdit: boolean; busy: boolean; close: () => void; save: (e: FormEvent<HTMLFormElement>) => Promise<void> }) {
  const initial = { title:entry?.title || '',content:entry?.content || '',date:entry?.event_date || '' }
  const [title,setTitle] = useState(initial.title)
  const [content,setContent] = useState(initial.content)
  const [date,setDate] = useState(initial.date)
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const old = document.body.style.overflow
    const focus = document.activeElement as HTMLElement | null
    document.body.style.overflow='hidden'; heading.current?.focus()
    return () => { document.body.style.overflow=old; focus?.focus() }
  },[])
  function dismiss() {
    if(busy) return
    if(canEdit && (title!==initial.title || content!==initial.content || date!==initial.date) && !window.confirm('约定的修改还没有保存，确定关闭吗？')) return
    close()
  }
  return <div className="modal-backdrop diary-backdrop" onClick={dismiss}><section className="diary-composer plan-composer" ref={panel} role="dialog" aria-modal="true" aria-labelledby="plan-heading" onClick={e => e.stopPropagation()} onKeyDown={e => {
    if(e.key==='Escape') {e.stopPropagation();dismiss()}
    if(e.key==='Tab') {
      const nodes=Array.from(panel.current?.querySelectorAll<HTMLElement>('input:not(:disabled),textarea:not(:disabled),button:not(:disabled)') || [])
      if(e.shiftKey && document.activeElement===nodes[0]) { e.preventDefault(); nodes.at(-1)?.focus() }
      if(!e.shiftKey && document.activeElement===nodes.at(-1)) { e.preventDefault(); nodes[0]?.focus() }
    }
  }}><header className="diary-composer-header"><div><span className="eyebrow">A PROMISE FOR OUR TOMORROWS</span><h2 id="plan-heading">{entry ? '我们说好的那件事。' : '把下一次期待，认真写下来。'}</h2></div><button type="button" aria-label="关闭约定" disabled={busy} onClick={dismiss}><X size={23}/></button></header><form className="diary-writing-form" onSubmit={save}><div className="diary-writing-area"><label className="diary-title-label">约定的名字<input ref={heading} name="title" maxLength={100} required value={title} readOnly={!canEdit} disabled={busy} onChange={e => setTitle(e.target.value)} placeholder="想和你一起做的事"/></label><label className="plan-date-input">约定日期{kind==='anniversary'?'':'（可以先不填）'}<input name="date" type="date" value={date} readOnly={!canEdit} disabled={busy} required={kind==='anniversary'} onChange={e => setDate(e.target.value)}/></label><label className="diary-body-label">我们的计划、细节和心情<textarea name="content" rows={14} maxLength={20000} value={content} readOnly={!canEdit} disabled={busy} onChange={e => setContent(e.target.value)} placeholder="想去哪里、准备些什么，还有为什么想和你一起……\n慢慢写，把这份期待好好留下。"/></label></div><footer className="diary-composer-footer"><span className="plan-edit-note">{canEdit?'共同的约定，双方都可以编辑和标记完成。':'这是对方写下的约定，可查看并在列表标记完成。'}</span><span className="diary-word-count">{content.length.toLocaleString()} / 20,000 字</span>{canEdit ? <button className="button" disabled={busy}>{busy?'正在保存…':entry?'保存修改':'收藏这个约定'}</button> : <button type="button" className="button" onClick={dismiss}>读完啦</button>}</footer></form></section></div>
}
