import type {Entry} from './lib'
// Retain letter/diary identity in the existing content field, without a schema upgrade.
const letterPrefix='<!--our-universe:letter:v1-->\n'
const textPrefix='<!--our-universe:text:v1-->\n'
export function encodeJournalContent(text:string,kind:'diary'|'letter'){
 const content=kind==='letter'?letterPrefix+text:text.startsWith(letterPrefix)||text.startsWith(textPrefix)?textPrefix+text:text
 if(content.length>20000)throw new Error('内容过长，请稍微缩短后再保存')
 return content
}
export function decodeJournalEntry(entry:Entry):Entry{
 if(entry.kind!=='diary')return entry
 if(entry.content.startsWith(textPrefix))return {...entry,content:entry.content.slice(textPrefix.length),journal_type:'diary'}
 if(entry.content.startsWith(letterPrefix))return {...entry,content:entry.content.slice(letterPrefix.length),journal_type:'letter'}
 return entry
}
export const journalTextLimit=20000-Math.max(letterPrefix.length,textPrefix.length)
