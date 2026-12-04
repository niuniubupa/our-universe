const PREFIX='our-universe-data-v1-'
export class AccountDataCache{
 private owner:string|null=null
 private epoch=0
 private storage:CacheStorage|undefined
 private memory=new Map<string,{at:number;value:unknown}>()
 private writes:Promise<unknown>=Promise.resolve()
 constructor(storage?:CacheStorage){this.storage=storage}
 setOwner(owner:string|null){if(owner===this.owner)return;this.owner=owner;this.epoch++;this.memory.clear();this.purge(owner?PREFIX+owner:undefined)}
 private key(name:string){return 'https://our-universe.invalid/data/'+encodeURIComponent(name)}
 private purge(keep?:string){this.writes=this.writes.catch(()=>{}).then(async()=>{try{for(const name of await this.storage?.keys()||[])if(name.startsWith(PREFIX)&&name!==keep)await this.storage!.delete(name)}catch{}})}
 async get<T>(name:string,maxAge=600000):Promise<T|undefined>{
  const owner=this.owner,epoch=this.epoch;if(!owner)return
  const hit=this.memory.get(name);if(hit&&Date.now()-hit.at<maxAge)return hit.value as T
  await this.writes;if(epoch!==this.epoch)return
  try{const response=await(await this.storage?.open(PREFIX+owner))?.match(this.key(name));if(response&&Date.now()-Number(response.headers.get('X-Cached-At')||0)<maxAge){const value=await response.json();if(epoch!==this.epoch)return;this.memory.set(name,{at:Number(response.headers.get('X-Cached-At')),value});return value as T}}catch{}
 }
 async put(name:string,value:unknown){
  const owner=this.owner,epoch=this.epoch;if(!owner)return
  const text=JSON.stringify(value);if(text.length>300000)return
  const at=Date.now();this.memory.set(name,{at,value});while(this.memory.size>4)this.memory.delete(this.memory.keys().next().value!)
  this.writes=this.writes.catch(()=>{}).then(async()=>{if(epoch!==this.epoch)return;try{const bucket=await this.storage?.open(PREFIX+owner);if(!bucket||epoch!==this.epoch)return;await bucket.put(this.key(name),new Response(text,{headers:{'Content-Type':'application/json','X-Cached-At':String(at)}}));const keys=await bucket.keys();for(const key of keys.slice(0,Math.max(0,keys.length-4)))await bucket.delete(key)}catch{}})
  await this.writes
 }
 async clear(){this.epoch++;this.memory.clear();this.purge();await this.writes}
 async flush(){await this.writes}
}
