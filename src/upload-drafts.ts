import type {VoiceDraft} from './voice'

type Checkpoint={
  position:number; id?:string; preview?:Blob; duration?:number; originalDone?:boolean; previewDone?:boolean
  photoReady?:boolean; metadataDone?:boolean; digest?:string; voiceId?:string; voiceUploaded?:boolean
}
export type UploadTask=Omit<Checkpoint,'voiceId'|'voiceUploaded'>&{
  file:File; voice?:VoiceDraft; state:'waiting'|'running'|'done'|'failed'; stage:string; error?:string
}
export type UploadSettings={date:string;province:string;story:string;loginVisible:boolean;voice?:VoiceDraft|null}
type Header=UploadSettings&{owner:string;batch:string;expires:number}
export type UploadDraft=Header&{tasks:UploadTask[]}

// An opt-in queue. Separate unchanged inputs from checkpoints so saving progress
// never re-serializes the entire batch. Never store a signed URL or upload policy.
const stores=['batches','files','progress']
function openDrafts(){
 return new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('our-universe-upload-drafts',2)
  request.onupgradeneeded=event=>{
   if(!event.oldVersion)for(const name of stores)request.result.createObjectStore(name)
   const batches=request.transaction!.objectStore('batches')
   batches.createIndex('owner','owner')
   batches.createIndex('expires','expires')
  }
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>resolve(request.result)
 })
}
async function write(change:(tx:IDBTransaction)=>void){
 const db=await openDrafts()
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction(stores,'readwrite')
   tx.oncomplete=()=>resolve()
   tx.onabort=()=>reject(tx.error)
   try{change(tx)}catch(reason){tx.abort();reject(reason)}
  })
 }finally{db.close()}
}
const range=(batch:string)=>IDBKeyRange.bound([batch,0],[batch,100])
function forget(tx:IDBTransaction,batch:string){
 tx.objectStore('batches').delete(batch)
 tx.objectStore('files').delete(range(batch))
 tx.objectStore('progress').delete(range(batch))
}
export async function discardBatch(batch:string){await write(tx=>forget(tx,batch))}
export async function keepBatch(owner:string,batch:string,settings:UploadSettings,tasks:UploadTask[]){
 const header:Header={owner,batch,...settings,expires:Date.now()+86400000}
 await write(tx=>{
  tx.objectStore('batches').add(header,batch)
  for(const task of tasks){
   const key=[batch,task.position]
   tx.objectStore('files').add({name:task.file.name,file:task.file},key)
   tx.objectStore('progress').add({position:task.position,digest:task.digest},key)
  }
 })
}
export async function checkpoint(batch:string,task:UploadTask){
 const {position,id,preview,duration,originalDone,previewDone,photoReady,metadataDone,digest,voice}=task
 const key=[batch,position]
 await write(tx=>{
  const progress=tx.objectStore('progress')
  if(task.state==='done'){
   progress.delete(key)
   tx.objectStore('files').delete(key)
   const pending=progress.count(range(batch))
   pending.onsuccess=()=>{if(!pending.result)forget(tx,batch)}
  }else{
   const record:Checkpoint={position,id,preview,duration,originalDone,previewDone,photoReady,metadataDone,digest,voiceId:voice?.id,voiceUploaded:voice?.uploaded}
   // Do not re-create a part already completed or discarded in another tab.
   const found=progress.getKey(key)
   found.onsuccess=()=>{if(found.result)progress.put(record,key)}
  }
 })
}

function readAll<T>(store:IDBObjectStore|IDBIndex,keys?:IDBKeyRange){
 return new Promise<T[]>((resolve,reject)=>{
  const request=store.getAll(keys)
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}
export async function pendingBatches(owner:string){
 if(typeof indexedDB==='undefined')return []
 const db=await openDrafts()
 try{
  const store=db.transaction('batches').objectStore('batches')
  const [batches,expired]=await Promise.all([
   readAll<Header>(store.index('owner'),IDBKeyRange.only(owner)),
   new Promise<IDBValidKey[]>((resolve,reject)=>{
    const request=store.index('expires').getAllKeys(IDBKeyRange.upperBound(Date.now()))
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
   })
  ])
  if(expired.length)await write(tx=>expired.forEach(key=>forget(tx,String(key))))
  return batches.filter(b=>b.expires>Date.now()).sort((a,b)=>b.expires-a.expires)
 }finally{db.close()}
}
export async function restoreBatch(owner:string):Promise<UploadDraft|undefined>{
 const header=(await pendingBatches(owner))[0]
 if(!header)return
 const db=await openDrafts()
 try{
  const tx=db.transaction(stores),keys=range(header.batch)
  const [files,records]=await Promise.all([
   readAll<{name:string;file:Blob}>(tx.objectStore('files'),keys),
   readAll<Checkpoint>(tx.objectStore('progress'),keys)
  ])
  if(!files.length||files.length!==records.length)return
  const tasks=records.map(({voiceId,voiceUploaded,...record},i):UploadTask=>{
   const {name,file}=files[i]
   return {...record,file:file instanceof File?file:new File([file],name,{type:file.type}),
    voice:header.voice&&voiceId?{...header.voice,id:voiceId,uploaded:voiceUploaded}:undefined,
    state:'waiting',stage:record.photoReady?'照片已保存，待继续':record.originalDone?'原文件已上传':'等待继续'}
  })
  return {...header,tasks}
 }finally{db.close()}
}
