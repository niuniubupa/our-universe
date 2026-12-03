import {shanghaiCalendarDate} from './calendar-date.ts'
import type {Entry,Photo} from './lib'
export type ScrapbookPage={layout:'photos'|'writing'|'keepsake';id:string;kind:'photo'|'diary'|'letter';date:string;title:string;text:string;fullText:string;photos:Photo[];allPhotos:Photo[];entry?:Entry;part:number;parts:number;missingPhotos:number}
export function splitJournalText(text:string,size=850){
 const characters=Array.from(text),parts:string[]=[],balancedSize=Math.max(1,Math.ceil(characters.length/Math.max(1,Math.ceil(characters.length/size))))
 for(let i=0;i<characters.length;i+=balancedSize)parts.push(characters.slice(i,i+balancedSize).join(''))
 return parts.length?parts:['']
}
export function buildScrapbook(entries:Entry[],photos:Photo[]):ScrapbookPage[]{
 const records:Array<{id:string;kind:ScrapbookPage['kind'];date:string;title:string;fullText:string;allPhotos:Photo[];entry?:Entry;missingPhotos:number}>=[]
 const linked=new Set<string>(),available=new Map(photos.filter(p=>p.ready).map(p=>[p.id,p]))
 for(const entry of entries.filter(e=>e.kind==='diary')){
  const ids=[...new Set(entry.photo_ids||[])],attached=ids.flatMap(id=>{const photo=available.get(id);if(!photo)return [];linked.add(id);return [photo]})
  records.push({id:`entry:${entry.id}`,kind:entry.journal_type==='letter'?'letter':'diary',date:entry.event_date||shanghaiCalendarDate(entry.created_at),title:entry.title,fullText:entry.content,allPhotos:attached,entry,missingPhotos:ids.length-attached.length})
 }
 const days=new Map<string,Photo[]>()
 for(const photo of available.values())if(!linked.has(photo.id)){const date=photo.taken_on||'';days.set(date,[...(days.get(date)||[]),photo])}
 for(const [date,items]of days)for(let start=0;start<items.length;start+=3){
  const attached=items.slice(start,start+3),fullText=attached.map(p=>[p.caption,p.story].filter(Boolean).join('\n')).filter(Boolean).join('\n\n')
  records.push({id:`photos:${attached.map(p=>p.id).join(',')}`,kind:'photo',date,title:date?`${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日的我们`:'某一天，也想好好记住',fullText,allPhotos:attached,missingPhotos:0})
 }
 records.sort((a,b)=>a.date===b.date?a.id.localeCompare(b.id,undefined,{numeric:true}):!a.date?1:!b.date?-1:b.date.localeCompare(a.date))
 return records.flatMap(record=>{
  const text=splitJournalText(record.fullText,600),pages:ScrapbookPage[]=[]
  if(record.allPhotos.length){
   const spreads=Math.max(Math.ceil(record.allPhotos.length/3),text.length)
   for(let part=0;part<spreads;part++){
    const images=record.allPhotos.slice(part*3,part*3+3)
    pages.push({...record,id:`${record.id}:${part}:left`,layout:images.length?'photos':'keepsake',text:'',photos:images,part,parts:spreads})
    pages.push({...record,id:`${record.id}:${part}:right`,layout:'writing',text:text[part]||'',photos:[],part,parts:spreads})
   }
  }else{
   for(let part=0;part<text.length;part++)pages.push({...record,id:`${record.id}:${part}`,layout:'writing',text:text[part],photos:[],part,parts:text.length})
   // Keep the next record's photographs on the left, even after a text-only letter.
   if(pages.length%2)pages.push({...record,id:`${record.id}:end`,layout:'keepsake',text:'',photos:[],part:0,parts:1})
  }
  return pages
 })
}
export function selectedJournalPhotos(values:FormDataEntryValue[]){
 const ids=[...new Set(values.map(String))]
 if(ids.length>12)throw new Error('每篇最多关联 12 张照片')
 if(ids.some(id=>!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))throw new Error('关联照片信息无效，请重新选择')
 return ids
}
