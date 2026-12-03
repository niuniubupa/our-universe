// Cursor through every eligible photo; never restrict the source to recent uploads.
export async function readLoginHistory(fetchPage,pageSize=500){
 const photos=new Map();let cursor=null
 for(;;){
  const page=await fetchPage(cursor,pageSize)
  for(const photo of page)photos.set(photo.id,photo)
  if(page.length<pageSize)break
  const next=page.at(-1)?.id
  if(!next||cursor!==null&&next<=cursor)throw new Error('Invalid login gallery cursor')
  cursor=next
 }
 return [...photos.values()]
}
export function sampleLoginHistory(photos,limit=120,random=Math.random){
 const ordered=[...photos].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))
 const selected=ordered.length<=limit?ordered:Array.from({length:limit},(_,i)=>{
  const start=Math.floor(i*ordered.length/limit),end=Math.floor((i+1)*ordered.length/limit)
  return ordered[start+Math.floor(random()*(end-start))]
 })
 // A larger library contributes photos from its entire history on every refresh.
 for(let i=selected.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[selected[i],selected[j]]=[selected[j],selected[i]]}
 return selected
}
