type StoryPhoto={caption?:string;story?:string}
export function normalizedMemoryText(text:string){return text.replace(/\r\n?/g,'\n').split('\n').map(line=>line.trimEnd()).join('\n').trim()}
export function photoMemoryText(photos:readonly StoryPhoto[]){
 const seen=new Set<string>()
 return photos.flatMap(photo=>{
  const story=normalizedMemoryText(photo.story||''),caption=normalizedMemoryText(photo.caption||'')
  const key=story?`story:${story}`:`caption:${caption}`
  if(!story&&!caption||seen.has(key))return []
  seen.add(key);return [[caption,story].filter(Boolean).join('\n')]
 }).join('\n\n')
}
export type JournalVoice={id:string;photo_id:string;owner_id:string;size:number;duration:number;content_type:string}
export function journalVoicesForPhotos(photoIds:readonly string[],notes:ReadonlyMap<string,JournalVoice>){
 const seen=new Set<string>()
 return photoIds.flatMap(id=>{const note=notes.get(id);if(!note||seen.has(note.id))return [];seen.add(note.id);return [note]})
}
export async function uniqueJournalVoices(notes:readonly JournalVoice[],dates:ReadonlyMap<string,string>,fingerprint:(note:JournalVoice)=>Promise<string>){
 const groups=new Map<string,JournalVoice[]>()
 for(const note of notes){
  // Metadata only shortlists candidates. Equal duration and size never prove
  // that two recordings contain the same voice.
  const key=JSON.stringify([dates.get(note.photo_id)||'',note.owner_id,note.size,note.duration,note.content_type])
  groups.set(key,[...(groups.get(key)||[]),note])
 }
 const candidates=[...groups.values()].filter(group=>group.length>1).flat(),hashes=new Map<string,string>()
 let index=0
 await Promise.all(Array.from({length:Math.min(2,candidates.length)},async()=>{
  while(index<candidates.length){const note=candidates[index++];try{const hash=await fingerprint(note);if(hash)hashes.set(note.id,hash)}catch{/* Keep unverifiable recordings visible. */}}
 }))
 const retained=new Set<string>()
 for(const group of groups.values()){
  const seen=new Set<string>()
  for(const note of group){const hash=hashes.get(note.id);if(!hash||!seen.has(hash)){retained.add(note.id);if(hash)seen.add(hash)}}
 }
 return notes.filter(note=>retained.has(note.id))
}
