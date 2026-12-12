import {canWarmPreviews} from './preview-preload'
import {supabase,loginPreviewCache,approveLoginPreviews} from './lib'
import {uniqueLoginPhotos,type LoginPicture} from './login-photo-selection'
import {LimitedTasks} from './limited-tasks'
export type PreparedLoginPicture=LoginPicture&{source:string;ratio:number}
const lane=new LimitedTasks(2),prepared=new Map<string,{picture:PreparedLoginPicture;image:HTMLImageElement}>(),pending=new Map<string,Promise<PreparedLoginPicture>>()
loginPreviewCache.subscribe(()=>prepared.clear())
let gallery:LoginPicture[]=[],validatedAt=0,request:Promise<LoginPicture[]>|undefined
let generation=0
export function invalidateLoginGallery(){
 generation++;gallery=[];validatedAt=0;request=undefined;prepared.clear();approveLoginPreviews([])
}
export function peekLoginGallery(){return Date.now()-validatedAt<180000?gallery:[]}
export async function getLoginGallery(force=false){
 if(!force&&Date.now()-validatedAt<30000)return gallery
 if(request)return request
 const token=generation
 request=(async()=>{const {data,error}=await supabase.functions.invoke('login-gallery',{body:{}});if(error)throw error
  if(token!==generation)return []
  gallery=uniqueLoginPhotos(Array.isArray(data?.photos)?data.photos:[]);approveLoginPreviews(gallery.map(photo=>photo.url));validatedAt=Date.now()
  const eligible=new Set(gallery.map(p=>p.id));for(const id of prepared.keys())if(!eligible.has(id))prepared.delete(id)
  return gallery
 })().finally(()=>{if(token===generation)request=undefined})
 return request
}
export function peekLoginPicture(picture:LoginPicture){const hit=prepared.get(picture.id);return hit&&loginPreviewCache.peek(picture.url)===hit.picture.url?hit.picture:undefined}
export function prepareLoginPicture(picture:LoginPicture,urgent=false):Promise<PreparedLoginPicture>{
 const hit=peekLoginPicture(picture);if(hit)return Promise.resolve(hit)
 const existing=pending.get(picture.id);if(existing)return existing
 const work=lane.run(async()=>{
  const release=loginPreviewCache.retain(picture.url)
  try{const url=await loginPreviewCache.get(picture.url),image=new Image();image.decoding='async';image.src=url;let timer:ReturnType<typeof setTimeout>|undefined
   try{await Promise.race([image.decode(),new Promise<never>((_resolve,reject)=>{timer=setTimeout(()=>{image.src='';reject(new Error('image decode timeout'))},5000)})])}finally{clearTimeout(timer)}
   const result={...picture,url,source:picture.url,ratio:image.naturalWidth/image.naturalHeight};prepared.delete(picture.id);prepared.set(picture.id,{picture:result,image});while(prepared.size>12)prepared.delete(prepared.keys().next().value!);return result
  }finally{release()}
 },urgent).finally(()=>pending.delete(picture.id))
 pending.set(picture.id,work);return work
}
export function warmLoginGallery(){
 let cancelled=false
 const timer=setTimeout(()=>{if(!canWarmPreviews(document.hidden,(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection))return;void getLoginGallery().then(async photos=>{for(const photo of photos.slice(0,6)){if(cancelled||document.hidden)break;try{await prepareLoginPicture(photo)}catch{}}}).catch(()=>{})},600)
 return()=>{cancelled=true;clearTimeout(timer)}
}
