const PREFIX='our-universe-previews-v1-'
const MAX_AGE=7*86400000
export function previewKey(source:string){
 try{const url=new URL(source);if(url.protocol!=='https:'||url.hostname!=='our-universe-photos-us.oss-cn-shanghai.aliyuncs.com'||!/^\/couple\/[\da-f-]+\/[\da-f-]+\/preview$/.test(url.pathname))return null;const process=url.searchParams.get('x-oss-process');if(process&&process!=='image/resize,m_lfit,w_480,h_480/format,webp')return null;return url.origin+url.pathname+(process?'?variant=480':'')}catch{return null}
}
type Options={timeoutMs?:number;readThrough?:(source:string)=>Promise<Response|undefined>;fallback?:(source:string)=>Promise<string>;prefix?:string;storage?:CacheStorage;fetcher?:typeof fetch;createURL?:(blob:Blob)=>string;revokeURL?:(url:string)=>void;now?:()=>number;maxBytes?:number;maxEntries?:number;maxMemoryBytes?:number;maxMemoryEntries?:number;concurrency?:number}
// Preview bytes only. Neither signing credentials nor original files are persisted.
export class PhotoPreviewCache{
 private pins=new Map<string,number>()
 private owner:string|undefined
 private epoch=0
 private memory=new Map<string,{url:string;size:number}>()
 private pending=new Map<string,Promise<string>>()
 private controllers=new Set<AbortController>()
 private writes:Promise<unknown>=Promise.resolve()
 private clearing:Promise<unknown>=Promise.resolve()
 private diskUsage=new Map<string,Map<string,number>>()
 private index:Promise<Map<string,string>>|undefined
 private active=0
 private waiters:Array<()=>void>=[]
 private listeners=new Set<()=>void>()
 private options:Required<Omit<Options,'storage'>>&Pick<Options,'storage'>
 constructor(options:Options={}){this.options={timeoutMs:15000,readThrough:async()=>undefined,fallback:async source=>source,prefix:PREFIX,fetcher:fetch,createURL:blob=>URL.createObjectURL(blob),revokeURL:url=>URL.revokeObjectURL(url),now:Date.now,maxBytes:100*1024*1024,maxEntries:400,maxMemoryBytes:24*1024*1024,maxMemoryEntries:64,concurrency:4,...options}}
 subscribe(listener:()=>void){this.listeners.add(listener);return()=>{this.listeners.delete(listener)}}
 setOwner(owner:string|null){if(this.owner===owner)return;const previous=this.owner;this.owner=owner||undefined;this.reset();this.clearing=this.purge(previous===undefined && owner?this.options.prefix+owner:undefined);this.notify()}
 private reset(){this.epoch++;this.index=undefined;for(const controller of this.controllers)controller.abort();this.controllers.clear();for(const item of this.memory.values())this.options.revokeURL(item.url);this.memory.clear();this.pins.clear();this.pending.clear();this.diskUsage.clear()}
 private notify(){for(const listener of this.listeners)listener()}
 retain(source:string){const key=previewKey(source),epoch=this.epoch;if(key)this.pins.set(key,(this.pins.get(key)||0)+1);return()=>{if(!key||epoch!==this.epoch)return;const count=(this.pins.get(key)||0)-1;if(count>0)this.pins.set(key,count);else this.pins.delete(key)}}
 async clear(){this.reset();this.clearing=this.purge();this.notify();await this.clearing}
 private purge(keep?:string){this.writes=this.writes.catch(()=>{}).then(async()=>{try{const names=await this.options.storage?.keys();await Promise.all((names||[]).filter(name=>name.startsWith(this.options.prefix)&&name!==keep).map(name=>this.options.storage!.delete(name)))}catch{/* Private browsing may disable storage. */}});return this.writes}
 peek(source:string){const key=previewKey(source);return key && this.owner?this.memory.get(key)?.url:undefined}
 // Return only a stable source whose bytes are already cached. No signing or download.
 async cachedSource(id:string,thumbnail=true):Promise<string|undefined>{
  if(!this.owner)return
  const epoch=this.epoch,owner=this.owner,variant=thumbnail?'480':'full'
  const match=(key:string)=>{const url=new URL(key);return url.pathname.split('/').at(-2)===id&&(url.searchParams.has('variant')?'480':'full')===variant}
  const source=(key:string)=>key.replace('?variant=480','?x-oss-process='+encodeURIComponent('image/resize,m_lfit,w_480,h_480/format,webp'))
  for(const key of this.memory.keys())if(match(key))return source(key)
  await this.clearing
  if(epoch!==this.epoch)return
  try{
   const bucket=await this.options.storage?.open(this.options.prefix+owner)
   if(!bucket||epoch!==this.epoch)return
   this.index??=bucket.keys().then(rows=>new Map(rows.map(row=>[row.url,row.url])))
   const keys=await this.index
   for(const key of keys.keys())if(match(key)){
    const response=await bucket.match(key)
    if(epoch!==this.epoch)return
    if(response&&this.options.now()-Number(response.headers.get('X-Cached-At')||0)<MAX_AGE)return source(key)
    keys.delete(key)
   }
  }catch{/* An unavailable cache must fall back to the server. */}
 }
 async cachedResponse(source:string):Promise<Response|undefined>{
  const key=previewKey(source),epoch=this.epoch,owner=this.owner
  if(!key||!owner)return
  await this.clearing;await this.writes
  if(epoch!==this.epoch)return
  try{const response=await(await this.options.storage?.open(this.options.prefix+owner))?.match(key);if(epoch===this.epoch&&response&&this.options.now()-Number(response.headers.get('X-Cached-At')||0)<MAX_AGE)return response}catch{}
 }
 get(source:string):Promise<string>{
  const key=previewKey(source)
  if(!key || !this.owner)return Promise.resolve(source)
  const hit=this.memory.get(key);if(hit){this.memory.delete(key);this.memory.set(key,hit);return Promise.resolve(hit.url)}
  const pending=this.pending.get(key);if(pending)return pending
  const epoch=this.epoch,owner=this.owner
  const work=this.load(source,key,owner,epoch,this.pins.has(key)).catch(()=>epoch===this.epoch?source:'').then(url=>url===source&&epoch===this.epoch?this.options.fallback(source):url).catch(()=>epoch===this.epoch?source:'').then(url=>epoch===this.epoch?url:'').finally(()=>{if(epoch===this.epoch)this.pending.delete(key)})
  this.pending.set(key,work);return work
 }
 private async load(source:string,key:string,owner:string,epoch:number,wasPinned:boolean){
  if(this.active>=this.options.concurrency)await new Promise<void>(resolve=>this.waiters.push(resolve))
  else this.active++
  try{
   await this.clearing
   if(wasPinned&&!this.pins.has(key))return source
   if(epoch!==this.epoch)return ''
   let blob:Blob|undefined
   try{
    const response=await (await this.options.storage?.open(this.options.prefix+owner))?.match(key)
    if(response && this.options.now()-Number(response.headers.get('X-Cached-At')||0)<MAX_AGE)blob=await response.blob()
   }catch{/* Storage is optional. */}
   if(!blob){const shared=await this.options.readThrough(source);if(epoch!==this.epoch)return '';if(shared){blob=await shared.blob();if(blob.size<=this.options.maxBytes)this.persist(key,blob,owner,epoch)}}
   if(epoch!==this.epoch)return ''
   if(!blob){
    const controller=new AbortController();this.controllers.add(controller)
    const timeout=setTimeout(()=>controller.abort(),this.options.timeoutMs)
    try{const response=await this.options.fetcher(source,{mode:'cors',credentials:'omit',signal:controller.signal,cache:'default'});if(!response.ok || !response.headers.get('Content-Type')?.startsWith('image/'))return source;blob=await response.blob()}finally{clearTimeout(timeout);this.controllers.delete(controller)}
    if(epoch!==this.epoch)return ''
    if(blob.size<=this.options.maxBytes)this.persist(key,blob,owner,epoch)
   }
   if(epoch!==this.epoch)return ''
   const byteLimit=Math.min(this.options.maxMemoryBytes,this.options.maxBytes),entryLimit=Math.min(this.options.maxMemoryEntries,this.options.maxEntries)
   let bytes=[...this.memory.values()].reduce((sum,item)=>sum+item.size,0)
   for(const [oldKey,item]of this.memory){
    if(this.memory.size<entryLimit&&bytes+blob.size<=byteLimit)break
    if(this.pins.has(oldKey))continue
    this.memory.delete(oldKey);bytes-=item.size;this.options.revokeURL(item.url)
   }
   // Mounted images are pinned: do not revoke an object URL still on screen.
   if(this.memory.size>=entryLimit||bytes+blob.size>byteLimit)return source
   const url=this.options.createURL(blob);this.memory.set(key,{url,size:blob.size});return url
  }finally{const next=this.waiters.shift();if(next)next();else this.active--}
 }
 private persist(key:string,blob:Blob,owner:string,epoch:number){
  this.writes=this.writes.catch(()=>{}).then(async()=>{
   if(epoch!==this.epoch || !this.options.storage)return
   try{
    const cache=await this.options.storage.open(this.options.prefix+owner)
    if(epoch!==this.epoch)return
    let sizes=this.diskUsage.get(owner)
    if(!sizes){sizes=new Map();for(const request of await cache.keys()){const item=await cache.match(request);sizes.set(request.url,Number(item?.headers.get('X-Photo-Bytes')||0))}this.diskUsage.set(owner,sizes)}
    await cache.delete(key)
    await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type,'X-Cached-At':String(this.options.now()),'X-Photo-Bytes':String(blob.size)}}))
    if(this.index)(await this.index).set(key,key)
    sizes.delete(key);sizes.set(key,blob.size)
    let total=[...sizes.values()].reduce((sum,size)=>sum+size,0)
    while(sizes.size>this.options.maxEntries || total>this.options.maxBytes){const oldest=sizes.entries().next().value;if(!oldest)break;await cache.delete(oldest[0]);if(this.index)(await this.index).delete(oldest[0]);sizes.delete(oldest[0]);total-=oldest[1]}
   }catch{/* Quota/CORS/storage failures must never prevent viewing a photo. */}
  })
 }
 async flush(){await this.writes}
}

export class SignedPreviewCache{
 private owner=''
 private epoch=0
 private urls=new Map<string,{url:string;until:number}>()
 private pending=new Map<string,Promise<string|undefined>>()
 private now:()=>number
 constructor(now=Date.now){this.now=now}
 setOwner(owner:string|null){if((owner||'')!==this.owner){this.owner=owner||'';this.clear()}}
 clear(){this.epoch++;this.urls.clear();this.pending.clear()}
 async read(ids:string[],loader:(ids:string[])=>Promise<{urls:Record<string,string>}>){
  if(!this.owner)return loader(ids)
  for(const [id,item]of this.urls)if(item.until<=this.now())this.urls.delete(id)
  const epoch=this.epoch,missing=[...new Set(ids)].filter(id=>!this.pending.has(id) && (!this.urls.has(id)||this.urls.get(id)!.until<=this.now()))
  if(missing.length){
   const batch=loader(missing)
   for(const id of missing){const task=batch.then(result=>{const url=result.urls[id];if(url && epoch===this.epoch){let expiry=this.now()+240000;try{expiry=Math.min(expiry,Number(new URL(url).searchParams.get('Expires'))*1000-30000)}catch{}if(expiry>this.now())this.urls.set(id,{url,until:expiry});if(this.urls.size>256)this.urls.delete(this.urls.keys().next().value!)}return url}).finally(()=>{if(epoch===this.epoch)this.pending.delete(id)});this.pending.set(id,task)}
  }
  const values=await Promise.all(ids.map(async id=>[id,await this.pending.get(id)||this.urls.get(id)?.url] as const))
  if(epoch!==this.epoch)throw new Error('登录账号已变化，请重新打开照片')
  return {urls:Object.fromEntries(values.filter(([,url])=>url)) as Record<string,string>}
 }
}
