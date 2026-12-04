type PhotoIdentity={id:string;taken_on?:string|null;owner_id:string;ready:boolean}
export function journalVoiceIdentity(photos:readonly PhotoIdentity[]){return JSON.stringify([...new Map(photos.filter(photo=>photo.ready).map(photo=>[photo.id,[photo.id,photo.taken_on||'',photo.owner_id]])).values()].sort((a,b)=>a[0].localeCompare(b[0])))}
export class JournalVoiceCache<T>{
 private values=new Map<string,T>()
 private pending=new Map<string,Promise<T>>()
 private controllers=new Set<AbortController>()
 private generation=0
 private loader:(key:string,signal:AbortSignal)=>Promise<T>
 private limit:number
 constructor(loader:(key:string,signal:AbortSignal)=>Promise<T>,limit=24){this.loader=loader;this.limit=limit}
 peek(key:string){const value=this.values.get(key);if(value!==undefined){this.values.delete(key);this.values.set(key,value)}return value}
 read(key:string):Promise<T>{
  const value=this.peek(key);if(value!==undefined)return Promise.resolve(value)
  const existing=this.pending.get(key);if(existing)return existing
  const generation=this.generation,controller=new AbortController();this.controllers.add(controller)
  const work=Promise.resolve().then(()=>this.loader(key,controller.signal)).then(value=>{
   if(controller.signal.aborted||generation!==this.generation)throw new Error('cancelled')
   this.values.set(key,value);while(this.values.size>this.limit)this.values.delete(this.values.keys().next().value!)
   return value
  }).finally(()=>{this.controllers.delete(controller);if(this.pending.get(key)===work)this.pending.delete(key)})
  this.pending.set(key,work);return work
 }
 clear(){this.generation++;for(const controller of this.controllers)controller.abort();this.controllers.clear();this.pending.clear();this.values.clear()}
}
