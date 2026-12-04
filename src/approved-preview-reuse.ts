import {previewKey} from './photo-cache.ts'
// Anonymous reuse is restricted to exact thumbnail keys freshly returned by
// login-gallery. Never enumerate private metadata, full previews or originals.
export class ApprovedPreviewReuse{
 private keys=new Set<string>()
 private validatedAt=0
 private storage:CacheStorage|undefined
 private now:()=>number
 constructor(storage?:CacheStorage,now=Date.now){this.storage=storage;this.now=now}
 allow(sources:readonly string[]){this.keys=new Set(sources.map(previewKey).filter((key):key is string=>Boolean(key?.endsWith('?variant=480'))));this.validatedAt=this.now()}
 async match(source:string){
  const key=previewKey(source),approved=this.keys
  if(!key||!approved.has(key)||this.now()-this.validatedAt>=180000)return
  try{for(const name of await this.storage?.keys()||[]){
   if(!name.startsWith('our-universe-previews-v1-'))continue
   const response=await(await this.storage!.open(name)).match(key)
   if(this.keys!==approved||this.now()-this.validatedAt>=180000)return
   if(response&&response.headers.get('Content-Type')?.startsWith('image/')&&this.now()-Number(response.headers.get('X-Cached-At')||0)<7*86400000)return response
  }}catch{}
 }
}
