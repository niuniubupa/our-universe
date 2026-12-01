import { createClient } from '@supabase/supabase-js'

// These are public application identifiers, never administrator credentials.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://clbmvqhojjuqlkezxrtv.supabase.co',
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_1cZJTMWbytQQqwrH9fdshg_GjE2EJV0',
)
export type Member = { id: string; display_name: string; slot: number }
export type Entry = { id: string; owner_id: string; kind: 'diary' | 'wish' | 'anniversary'; title: string; content: string; event_date: string | null; private: boolean; done: boolean; created_at: string }
export type Photo = { id: string; owner_id: string; caption: string; created_at: string; ready: boolean; url?: string }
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
export async function media(body: object) {
  const { data, error } = await supabase.functions.invoke('photo-access', { body })
  if (error) throw new Error('照片服务未就绪或请求失败，请检查后台函数配置和网络')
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
