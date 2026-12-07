import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, CalendarHeart, CalendarDays, Check, CheckCheck, Clock3, Heart, Plus, Sparkles, Star, Trash2, X } from 'lucide-react'
import { today, type Entry } from './lib'
import {arrangePlans,planCalendar,planDays,planProgress} from './plan-layout'
import './plan-experience.css'

type PlanProps={entries:Entry[];busy:boolean;open:(e:Entry)=>void;add:()=>void;toggle:(e:Entry)=>void;archive:(e:Entry)=>void}
const planDate=(date:string)=>`${date.slice(0,4)}年${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日`
export function PlanList(props:PlanProps){
 const [day,setDay]=useState(today)
 useEffect(()=>{const tick=setInterval(()=>setDay(today()),60000);return()=>clearInterval(tick)},[])
 const {featured,upcoming,wishes,overdue,completed,scheduledCount}=arrangePlans(props.entries,day)
 const remaining=featured?.event_date?planDays(day,featured.event_date):null
 const progress=featured?Math.round(planProgress(featured,day)*100):0
 return <div className="plan-experience">
  <header className="promise-page-heading"><div><span>SO MANY TOMORROWS WITH YOU</span><h1>把下一次，留给我们<span>♡</span></h1><p>把约定认真记下，让期待慢慢靠近。</p></div><button className="button" onClick={props.add}><Plus size={17}/>写一个新约定</button></header>
  <div className="promise-summary"><span><CalendarDays size={15}/><b>{scheduledCount}</b>个日子，正在靠近</span><span><Heart size={15}/><b>{wishes.length}</b>件想一起做的事</span><span><CheckCheck size={15}/><b>{completed.length}</b>份已经实现的约定</span></div>
  {featured?<section data-unread-id={featured.id} className={'promise-spotlight'+(remaining===0?' promise-is-today':'')} aria-label="最近到来的约定">
   <div className="promise-confetti" aria-hidden="true"><i>✧</i><i>♡</i><i>✦</i><i>✧</i><i>♡</i></div>
   <div className="promise-hero-story"><div className="promise-hero-label"><Sparkles size={15}/>{remaining===0?'今天，就是我们说好的那天':remaining!<=7?'快到啦，准备和你一起':'下一件最值得期待的事'}<span>{featured.kind==='anniversary'?'纪念日':'共同计划'}</span></div><h2>{featured.title}</h2><p className="promise-hero-note">{featured.content||'想到这一天会和你一起度过，就已经开始开心了。'}</p><div className="promise-hero-date"><CalendarHeart size={18}/><time dateTime={featured.event_date!}>{planDate(featured.event_date!)}</time><span>留给我们的一天</span></div><div className="promise-progress-heading"><span>从写下约定，到一起赴约</span><span>{remaining===0?'期待，终于抵达':'期待正在靠近'}</span></div><div className="promise-progress" role="progressbar" aria-label="约定日期进度" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{width:progress+'%'}}/></div><div className="promise-hero-actions"><button className="button" onClick={()=>props.open(featured)}>打开这份期待<ArrowUpRight size={16}/></button><button className="promise-finish" disabled={props.busy} onClick={()=>props.toggle(featured)}><Check size={16}/>我们完成啦</button><button className="promise-delete" aria-label={'移入回收站：'+featured.title} disabled={props.busy} onClick={()=>props.archive(featured)}><Trash2 size={15}/></button></div></div>
   <div className="promise-hero-calendar"><span className="promise-ticket-tab">SAVE THE DATE</span><div className="promise-countdown"><span>{remaining===0?'终于等到':'距离这份约定，还有'}</span>{remaining===0?<strong className="promise-today-word">今天</strong>:<div><strong>{remaining}</strong><span>天</span></div>}<small>{remaining===0?'把这一天，过成想记住的样子':'多一点期待，就离幸福近一点'}</small></div><PromiseCalendar date={featured.event_date!}/><div className="promise-ticket-foot"><Heart size={12}/>WITH YOU, ALWAYS</div></div>
  </section>:<section className="promise-empty-hero"><div aria-hidden="true"><CalendarHeart size={44}/><Sparkles size={24}/></div><span>OUR NEXT LITTLE ADVENTURE</span><h2>下一次，想和你一起……</h2><p>选一个日子，约一场见面，或留下一件期待的小事。</p><button className="button" onClick={props.add}><Plus size={16}/>写下下一次期待</button></section>}
  {upcoming.length>0&&<section className="promise-section"><header><div><span className="promise-section-mark"><Clock3 size={18}/></span><div><h2>接下来，也想和你一起</h2><p>一个一个日子，慢慢走到我们面前。</p></div></div><span>{upcoming.length} 个约定</span></header><div className="promise-next-grid">{upcoming.map((entry,index)=><PromiseCard key={entry.id} entry={entry} index={index} day={day} {...props}/>)}<button className="promise-add-card" onClick={props.add}><Plus size={25}/><strong>还有什么，想和我一起？</strong><span>再添一份期待</span></button></div></section>}
  <section className="promise-section promise-wish-section"><header><div><span className="promise-section-mark"><Heart size={18}/></span><div><h2>不用定日子，也想一起做</h2><p>慢一点没关系，我们还有很多以后。</p></div></div><button onClick={props.add}><Plus size={14}/>许个小心愿</button></header>{wishes.length?<div className="promise-wish-grid">{wishes.map((entry,index)=><PromiseCard key={entry.id} entry={entry} index={index} day={day} {...props}/>)}</div>:<button className="promise-empty-wish" onClick={props.add}><Star size={20}/><span>一起看海、一起做饭，或者一起虚度一个下午……</span><ArrowUpRight size={17}/></button>}</section>
  {overdue.length>0&&<section className="promise-section promise-unfinished"><header><div><span className="promise-section-mark"><CalendarHeart size={18}/></span><div><h2>等我们，重新约个日子</h2><p>日期过去了，这份约定仍然在；完成或改期都由我们决定。</p></div></div><span>{overdue.length} 个待续</span></header><div className="promise-wish-grid">{overdue.map((entry,index)=><PromiseCard key={entry.id} entry={entry} index={index} day={day} {...props}/>)}</div></section>}
  {completed.length>0&&<details className="promise-completed"><summary><span><CheckCheck size={19}/>我们已经一起实现的事</span><span>{completed.length} 份回忆<Plus size={15}/></span></summary><div className="promise-wish-grid">{completed.map((entry,index)=><PromiseCard key={entry.id} entry={entry} index={index} day={day} {...props}/>)}</div></details>}
 </div>
}
function PromiseCalendar({date}:{date:string}){
 const calendar=planCalendar(date)
 return <div className="promise-mini-calendar" aria-label={planDate(date)}><header><span>{calendar.year}</span><strong>{calendar.month} 月</strong><CalendarHeart size={15}/></header><div className="promise-calendar-week" aria-hidden="true">{['一','二','三','四','五','六','日'].map(d=><span key={d}>{d}</span>)}</div><div className="promise-calendar-days" aria-hidden="true">{calendar.cells.map((d,i)=><span key={i} className={d===calendar.day?'is-our-day':''}>{d}{d===calendar.day&&<i>♡</i>}</span>)}</div></div>
}
function PromiseCard({entry,index,day,busy,open,toggle,archive}:{entry:Entry;index:number;day:string}&Pick<PlanProps,'busy'|'open'|'toggle'|'archive'>){
 const remaining=entry.event_date?planDays(day,entry.event_date):null
 return <article data-unread-id={entry.id} className={'promise-card promise-card-'+index%3+(entry.done?' promise-card-done':'')}><div className="promise-card-top"><span>{entry.kind==='anniversary'?<CalendarHeart size={15}/>:<Heart size={15}/>} {entry.kind==='anniversary'?'纪念日':entry.event_date?'共同计划':'小心愿'}</span><small>{entry.done?'已完成':remaining===null?'慢慢实现':remaining<0?'等待续约':remaining===0?'就是今天':`还有 ${remaining} 天`}</small></div><button className="promise-card-open" onClick={()=>open(entry)}>{entry.event_date&&<div className="promise-card-date"><strong>{entry.event_date.slice(8,10)}</strong><span>{Number(entry.event_date.slice(5,7))} 月 / {entry.event_date.slice(0,4)}</span></div>}<h3>{entry.title}</h3>{entry.content&&<p>{entry.content}</p>}</button><footer className="promise-card-footer"><button onClick={()=>open(entry)}>读读我们的约定<ArrowUpRight size={13}/></button><label className="promise-status-control"><span>修改状态</span><select aria-label={'修改状态：'+entry.title} value={entry.done?'done':'pending'} disabled={busy} onChange={event=>{if((event.target.value==='done')!==entry.done)toggle(entry)}}><option value="pending">未完成</option><option value="done">已完成</option></select></label><button className="promise-card-remove" disabled={busy} aria-label={'移入回收站：'+entry.title} onClick={()=>archive(entry)}><Trash2 size={14}/></button></footer></article>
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
