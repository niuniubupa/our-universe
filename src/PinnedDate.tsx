import {Heart} from 'lucide-react'

export function PinnedDate({date,count}:{date:string;count:number}){
 return <header className="pinned-day-heading">
  <div className="pinned-date-seal" aria-hidden="true"><span>{date?date.slice(5,7)+' 月':'某天'}</span><strong>{date?date.slice(8,10):'♡'}</strong><small>{date?date.slice(0,4):'WITH YOU'}</small></div>
  <div className="pinned-date-copy"><span className="pinned-date-kicker">A DAY TO KEEP</span><h2>{date?<time dateTime={date}>{Number(date.slice(5,7))}月{Number(date.slice(8,10))}日的珍藏</time>:'未标日期的珍藏'}</h2><p><Heart size={12}/>{count} 张回忆 · 好好收藏这一天</p></div>
  <span className="pinned-date-rule" aria-hidden="true"/>
 </header>
}
