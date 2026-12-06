import {recoverPreview} from '../_shared/recover-preview.mjs'
import {previewContentType} from '../_shared/preview-format.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'
import {validMediaUpload,isVideoType} from '../_shared/media-files.ts'
import { objectKey, signedRead, uploadPolicy } from '../_shared/oss.mjs'

const origins = (Deno.env.get('ALLOWED_ORIGINS') || 'https://niuniubupa.github.io').split(',').map(v => v.trim())
const config = {
  accessKey: Deno.env.get('OSS_ACCESS_KEY_ID') || '',
  secret: Deno.env.get('OSS_ACCESS_KEY_SECRET') || '',
  bucket: 'our-universe-photos-us',
  // Use the official endpoint first. A CNAME does not make a private file public.
  host: 'https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com',
}
const PUBLIC_KEY = Deno.env.get('APP_SUPABASE_PUBLISHABLE_KEY') || 'sb_publishable_1cZJTMWbytQQqwrH9fdshg_GjE2EJV0'

Deno.serve(async request => {
  const origin = request.headers.get('origin') || ''
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(origins.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}) }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (origin && !origins.includes(origin)) return reply({ error: '不允许的网站来源' }, 403)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } })
  if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)
  try {
    const auth = request.headers.get('Authorization') || ''
    if (!auth.startsWith('Bearer ')) return reply({ error: '请先登录' }, 401)
    const client = createClient(Deno.env.get('SUPABASE_URL')!, PUBLIC_KEY, { global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } })
    // Do not replace with JWT decoding: getUser verifies the token remotely.
    const { data: { user }, error: authError } = await client.auth.getUser(auth.slice(7))
    if (authError || !user) return reply({ error: '登录已过期，请重新登录' }, 401)
    const member = await client.from('members').select('id').eq('id', user.id).maybeSingle()
    if (member.error || !member.data) return reply({ error: '你不属于这个双人空间' }, 403)
    if (!config.secret || !config.accessKey) return reply({ error: '请先在后台设置 OSS 访问密钥' }, 503)
    const body = await request.json()
    if (body.action === 'upload') {
      const previewType=previewContentType(body.previewContentType)
      if (!validMediaUpload(body.contentType,body.size,body.previewSize,body.duration)) return reply({error:'格式或大小不符合要求：照片最多20MB；视频最多100MB、10分钟'},400)
      const id = body.id || crypto.randomUUID()
      // Validate IDs and always resolve retries through caller-scoped RLS.
      objectKey(user.id, id, 'original')
      if (body.id) {
        const { data: existing, error } = await client.from('photos').select('id,content_type,size,preview_size,duration').eq('id', id).eq('owner_id', user.id).is('deleted_at', null).single()
        if (error || !existing) return reply({ error: '无法重试：记录不存在或不属于当前账号' }, 403)
        if (existing.content_type !== body.contentType || existing.size !== body.size || existing.preview_size !== body.previewSize || isVideoType(body.contentType)&&Math.abs(existing.duration-body.duration)>.05) return reply({ error: '重试文件与原始上传记录不匹配' }, 409)
      } else {
        const { error } = await client.from('photos').insert({ id, owner_id: user.id, caption: String(body.caption || '').slice(0,200), content_type: body.contentType, size: body.size, preview_size: body.previewSize, ...(isVideoType(body.contentType)?{duration:body.duration}:{}) })
        if (error) throw error
      }
      const original = await uploadPolicy(config, objectKey(user.id, id, 'original'), body.contentType, body.size, Date.now(), isVideoType(body.contentType)?900000:120000)
      const preview = await uploadPolicy(config, objectKey(user.id, id, 'preview'), previewType, body.previewSize, Date.now(), isVideoType(body.contentType)?900000:120000)
      return reply({ id, original, preview })
    }
    if (body.action === 'finalize'||body.action==='recover') {
      const { data: photo, error } = await client.from('photos').select('*').eq('id', body.id).eq('owner_id', user.id).is('deleted_at', null).single()
      if (error || !photo) return reply({ error: '找不到这张照片' }, 404)
      if(body.action==='recover'&&!photo.ready){
        try{
          const size=await recoverPreview(config,photo)
          if(size!==null){
            const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
            const updated=await admin.from('photos').update({preview_size:size}).eq('id',photo.id).eq('owner_id',user.id).eq('ready',false).is('deleted_at',null).select('id').single()
            if(updated.error)throw new Error('预览图已补传，但保存恢复信息失败，请重试恢复')
            photo.preview_size=size
          }
        }catch(e){return reply({error:e instanceof Error?e.message:'恢复预览图失败，请稍后重试'},409)}
      }
      for (const variant of ['original','preview']) {
        const label = variant === 'original' ? '原图' : '预览图'
        let result: Response
        try {
          result = await fetch(await signedRead(config, objectKey(user.id, photo.id, variant), 'HEAD'), { method: 'HEAD', headers: { 'Accept-Encoding': 'identity' }, signal: AbortSignal.timeout(15000) })
        } catch {
          return reply({ error: `${label}已上传，但照片接口连接 OSS 验证文件失败或超时。稍后使用“恢复已上传照片”重试` }, 502)
        }
        if (!result.ok) {
          console.error('oss-head failed', { variant, status: result.status, requestId: result.headers.get('x-oss-request-id') })
          const reason = result.status === 403 ? '请检查 RAM 是否拥有新 Bucket 的 oss:GetObject 权限及密钥是否配对' : result.status === 404 ? '未找到文件，请核对新 Bucket 及文件路径' : '请查看照片接口调用日志'
          return reply({ error: `确认${label}失败：OSS HTTP ${result.status}，${reason}` }, 502)
        }
        const expectedSize = variant === 'original' ? photo.size : photo.preview_size
        const expectedType = variant === 'original' ? photo.content_type : 'image/webp'
        const actualSize = Number(result.headers.get('content-length'))
        const actualType = result.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        if (actualSize !== expectedSize) return reply({ error: `${label}大小不匹配：预期 ${expectedSize} 字节，实际 ${actualSize} 字节；请核对文件是否完整` }, 409)
        if (variant==='preview' ? !['image/webp','image/png'].includes(actualType||'') : actualType !== expectedType) return reply({ error: `${label}格式不匹配：预期 ${expectedType}，实际 ${actualType || '未返回类型'}；请检查 OSS 文件元信息` }, 409)
      }
      const updated = await client.from('photos').update({ ready: true }).eq('id', photo.id)
      if (updated.error) return reply({ error: `文件验证成功，但相册登记失败（数据库代码 ${updated.error.code}），请检查 photos 表的 ready 更新权限` }, 500)
      return reply({ ok: true })
    }
    if (body.action === 'read') {
      if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 100 || body.ids.some((id: unknown) => typeof id !== 'string')) return reply({ error: '无效的照片请求' }, 400)
      const { data, error } = await client.from('photos').select('id,owner_id,content_type').in('id', body.ids).eq('ready', true).is('deleted_at', null)
      if (error) throw error
      const urls = Object.fromEntries(await Promise.all(data.map(async photo => [photo.id, await signedRead(config, objectKey(photo.owner_id, photo.id, body.original === true ? 'original' : 'preview'), 'GET', Date.now(), body.original===true&&isVideoType(photo.content_type)?900:300,body.original!==true&&body.thumbnail===true?'image/resize,m_lfit,w_480,h_480/format,webp':'')])))
      return reply({ urls })
    }
    return reply({ error: '未知操作' }, 400)
  } catch (error) {
    // Do not print bearer tokens, signed URLs or request bodies to logs.
    console.error('photo-access failed', error instanceof Error ? error.name : 'request error')
    return reply({ error: '照片请求失败，请检查后台配置或稍后重试' }, 500)
  }
})
