const SHELL=SHELL_PREFIX+APP_VERSION,RUNTIME=RUNTIME_PREFIX+APP_VERSION
const scope=new URL(APP_BASE,self.location.origin).href
let writes=Promise.resolve()
self.addEventListener('install',event=>{event.waitUntil((async()=>{
 const cache=await caches.open(SHELL)
 try{for(const path of PRECACHE){const url=new URL(path,self.location.origin).href,response=await fetch(new Request(url,{cache:'no-cache',credentials:'same-origin'}));if(!response.ok)throw new Error('App files unavailable');await cache.put(url,response)}}catch(error){await caches.delete(SHELL);throw error}
})())})
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
 const names=await caches.keys()
 for(const prefix of [SHELL_PREFIX,RUNTIME_PREFIX]){const current=prefix+APP_VERSION,previous=names.filter(name=>name.startsWith(prefix)&&name!==current).slice(-1);for(const name of names)if(name.startsWith(prefix)&&name!==current&&!previous.includes(name))await caches.delete(name)}
 await self.clients.claim()
})())})
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')void self.skipWaiting()})
async function staticResponse(request,event){
 const shell=await caches.open(SHELL),runtime=await caches.open(RUNTIME)
 const hit=await shell.match(request,{ignoreSearch:true})||await runtime.match(request)
 if(hit)return hit
 // Keep the previous bundle usable in another tab until that tab reloads.
 for(const name of (await caches.keys()).filter(name=>name.startsWith(SHELL_PREFIX)&&name!==SHELL)){const old=await(await caches.open(name)).match(request);if(old)return old}
 const response=await fetch(request)
 if(cacheableStatic(response)){
  const copy=response.clone()
  writes=writes.catch(()=>{}).then(async()=>{
   const bytes=await copy.arrayBuffer();if(bytes.byteLength>8*1024*1024)return
   const headers=new Headers(copy.headers);headers.set('X-App-Bytes',String(bytes.byteLength))
   await runtime.put(request,new Response(bytes,{status:copy.status,statusText:copy.statusText,headers}))
   const keys=await runtime.keys();let size=0;const sizes=[]
   for(const key of keys){const stored=await runtime.match(key),length=Number(stored?.headers.get('X-App-Bytes')||0);sizes.push(length);size+=length}
   let index=0;while(keys.length-index>60||size>32*1024*1024){await runtime.delete(keys[index]);size-=sizes[index++]}
  }).catch(()=>{})
  event.waitUntil(writes)
 }
 return response
}
self.addEventListener('fetch',event=>{
 const strategy=pwaRequestStrategy(event.request,scope)
 if(strategy==='navigation')event.respondWith((async()=>{const cached=await(await caches.open(SHELL)).match(new URL('index.html',scope).href);return cached||fetch(event.request)})())
 else if(strategy==='static')event.respondWith(staticResponse(event.request,event))
 // Authentication, uploads, chat, voice and signed OSS traffic remain untouched.
})
