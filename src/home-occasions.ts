import type {Entry} from './lib'
export function occasions(day:string,startDate:string,entries:Entry[]){
 const sameDay=(date?:string|null)=>!!date&&date<=day&&date.slice(5)===day.slice(5)
 const events=entries.filter(e=>!e.private&&e.kind!=='diary'&&sameDay(e.event_date))
 const birthday=events.some(e=>e.title.includes('生日'))
 const anniversary=sameDay(startDate)||events.some(e=>e.kind==='anniversary'&&!e.title.includes('生日'))
 return {birthday,anniversary}
}
