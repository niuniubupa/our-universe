type Result={urls:Record<string,string>}
type Options={read:(ids:string[],full:boolean)=>Promise<Result>;load:(url:string)=>Promise<unknown>;delay?:number}
export class PreviewWarmupQueue{
 private queued:Promise<unknown>=Promise.resolve()
 private options:Options
 constructor(options:Options){this.options=options}
 schedule(ids:readonly string[],full:boolean,allowed:()=>boolean){
  let cancelled=false
  const selected=[...new Set(ids)].slice(0,full?2:12)
  if(!selected.length)return()=>{}
  const valid=()=>!cancelled&&allowed()
  const timer=setTimeout(()=>{
   this.queued=this.queued.catch(()=>{}).then(async()=>{
    if(!valid())return
    const {urls}=await this.options.read(selected,full)
    // One background download at a time; keep slots free for visible images.
    for(const id of selected){if(!valid())break;if(urls[id]){try{await this.options.load(urls[id])}catch{/* Prefetch must never interrupt reading. */}}}
   }).catch(()=>{})
  },this.options.delay??400)
  return()=>{cancelled=true;clearTimeout(timer)}
 }
 async flush(){await this.queued}
}
export function canWarmPreviews(hidden:boolean,connection?:{saveData?:boolean;effectiveType?:string}){return !hidden&&!connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType||'')}
export function adjacentJournalPhotoIds(pages:readonly {photos:readonly {id:string}[]}[],base:number,step=2){
 const next=pages.slice(base+step,base+step*2),previous=pages.slice(Math.max(0,base-step),base)
 return [...new Set([...next,...previous].flatMap(page=>page.photos.map(photo=>photo.id)))].slice(0,12)
}
