import {shanghaiCalendarDate} from './calendar-date.ts'
import type {Entry} from './lib'
export const planDays=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000)
export function arrangePlans(entries:Entry[],day:string){
 const plans=entries.filter(e=>e.kind!=='diary')
 const chronological=(a:Entry,b:Entry)=>(a.event_date||'9999').localeCompare(b.event_date||'9999')||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)
 const pending=plans.filter(e=>!e.done),upcoming=pending.filter(e=>e.event_date&&e.event_date>=day).sort(chronological)
 return {featured:upcoming[0],upcoming:upcoming.slice(1),wishes:pending.filter(e=>!e.event_date).sort(chronological),overdue:pending.filter(e=>e.event_date&&e.event_date<day).sort((a,b)=>chronological(b,a)),completed:plans.filter(e=>e.done).sort((a,b)=>chronological(b,a)),scheduledCount:upcoming.length}
}
export function planCalendar(date:string){
 const year=Number(date.slice(0,4)),month=Number(date.slice(5,7)),day=Number(date.slice(8,10))
 const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7,count=new Date(Date.UTC(year,month,0)).getUTCDate()
 return {year,month,day,cells:Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>i>=offset&&i<offset+count?i-offset+1:null)}
}
export function planProgress(entry:Entry,day:string){
 if(!entry.event_date)return 0
 const start=shanghaiCalendarDate(entry.created_at),total=planDays(start,entry.event_date)
 return Math.max(0,Math.min(1,total<=0?(day>=entry.event_date?1:0):planDays(start,day)/total))
}
