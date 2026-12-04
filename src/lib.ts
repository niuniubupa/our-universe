import { LoginSessionStore } from './login-session'
import { createClient } from '@supabase/supabase-js'
import { photoError } from './media-errors'
import { PhotoPreviewCache, SignedPreviewCache } from './photo-cache'

let browserStorage:CacheStorage|undefined
try{browserStorage=globalThis.caches}catch{/* Some browsers disallow persistent storage. */}
export const previewCache=new PhotoPreviewCache({storage:browserStorage,fetcher:(input,init)=>fetch(input,init)})
const signedPreviews=new SignedPreviewCache()
let signingEpoch=0,signingOwner:string|null=null
export function setPhotoCacheOwner(owner:string|null){if(owner!==signingOwner){signingEpoch++;signingOwner=owner};previewCache.setOwner(owner);signedPreviews.setOwner(owner)}
export async function clearPhotoCache(){signedPreviews.clear();await previewCache.clear()}

// These are public application identifiers, never administrator credentials.
const supabaseUrl=import.meta.env.VITE_SUPABASE_URL || 'https://clbmvqhojjuqlkezxrtv.supabase.co'
const sessionKey=`sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
let loginStorage:Storage|undefined
try{loginStorage=globalThis.localStorage}catch{}
export const loginSessionStore=new LoginSessionStore(loginStorage,sessionKey)
export const supabase = createClient(
  supabaseUrl,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_1cZJTMWbytQQqwrH9fdshg_GjE2EJV0',
  {auth:{persistSession:true,storage:loginSessionStore,storageKey:sessionKey}},
)
export type Member = { id: string; display_name: string; slot: number }
export type Entry = { photo_ids?: string[]; journal_type?: 'diary'|'letter'; id: string; owner_id: string; kind: 'diary' | 'wish' | 'anniversary'; title: string; content: string; event_date: string | null; private: boolean; done: boolean; created_at: string }
export type Photo = { content_type?:string; duration?:number|null; id: string; owner_id: string; caption: string; province_code?: string | null; taken_on?: string | null; story?: string; login_visible?: boolean; created_at: string; ready: boolean; url?: string }
export type Message = { id: string; owner_id: string; content: string; created_at: string }
export const dateText = (value: string) => new Date(value).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
export const daysBetween = (start: string, end = today()) => Math.round((Date.parse(end+'T00:00:00Z') - Date.parse(start+'T00:00:00Z')) / 86400000)
export function explain(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String(error.message) : '操作失败，请重试'
  if (/Invalid login credentials/.test(message)) return '邮箱或密码不正确'
  if (/Failed to fetch|NetworkError/.test(message)) return '网络连接失败，请检查网络后重试'
  return message
}
export async function media(body: { action: string; [key: string]: unknown }) {
  if(body.action==='read' && body.original!==true && body.fullPreview!==true && Array.isArray(body.ids))return signedPreviews.read(body.ids,ids=>queuePreviewReads(ids))
  return invokeMedia(body)
}
let queuedPreviewReads:Array<{ids:string[];epoch:number;resolve:(r:{urls:Record<string,string>})=>void;reject:(e:unknown)=>void}>=[]
let previewFlush:ReturnType<typeof setTimeout>|undefined
function queuePreviewReads(ids:string[]):Promise<{urls:Record<string,string>}>{
 return new Promise((resolve,reject)=>{queuedPreviewReads.push({ids,epoch:signingEpoch,resolve,reject});if(previewFlush)return;previewFlush=setTimeout(async()=>{
  previewFlush=undefined;const queue=queuedPreviewReads;queuedPreviewReads=[];const epoch=signingEpoch,valid=queue.filter(r=>r.epoch===epoch);for(const r of queue)if(r.epoch!==epoch)r.reject(new Error('登录账号已变化'))
  const all=[...new Set(valid.flatMap(r=>r.ids))],urls:Record<string,string>={}
  try{for(let i=0;i<all.length;i+=100){const r=await invokeMedia({action:'read',thumbnail:true,ids:all.slice(i,i+100)});Object.assign(urls,r.urls)}if(epoch!==signingEpoch)throw new Error('登录账号已变化');valid.forEach(r=>r.resolve({urls}))}catch(e){valid.forEach(r=>r.reject(e))}
 },0)})
}
async function invokeMedia(body: { action: string; [key: string]: unknown }) {
  const { data, error } = await supabase.functions.invoke('photo-access', { body })
  if (error) throw new Error(await photoError(error, body.action))
  if (!data) throw new Error('照片接口返回空响应，请检查函数部署')
  if (data.error) throw new Error(data.error)
  return data
}
export async function thumbnail(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('请上传 JPG、PNG 或 WebP 照片；HEIC 请先转换')
  if (file.size > 20 * 1024 * 1024) throw new Error('每张照片最大 20MB')
  const bitmap = await createImageBitmap(file)
  const ratio = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * ratio); canvas.height = Math.round(bitmap.height * ratio)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close()
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('照片处理失败')), 'image/webp', .82))
}

