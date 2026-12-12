import {createClient} from 'npm:@supabase/supabase-js@2'
import {signedRead,uploadPolicy} from '../_shared/oss.mjs'
import {validVoice,voiceType,voiceObjectKey} from '../_shared/voice.mjs'
import {verifyVoiceObject} from '../_shared/verify-voice.mjs'
const origins=(Deno.env.get('ALLOWED_ORIGINS')||'https://niuniubupa.github.io').split(',').map(s=>s.trim())
const config={accessKey:Deno.env.get('OSS_ACCESS_KEY_ID')||'',secret:Deno.env.get('OSS_ACCESS_KEY_SECRET')||'',bucket:'our-universe-photos-us',host:'https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com'}
const url=Deno.env.get('SUPABASE_URL')!
// Use a dedicated HTTP/1.1 connection when this runtime supports custom clients.
let ossClient:Deno.HttpClient|undefined
try{ossClient=Deno.createHttpClient({http2:false,poolIdleTimeout:0})}catch{/* Hosted runtimes can restrict custom clients. */}
const ossFetch:typeof fetch=(input,init)=>fetch(input,ossClient?{...init,client:ossClient}:init)
Deno.serve(async request=>{
 const origin=request.headers.get('origin')||''
 const headers={'Content-Type':'application/json','Cache-Control':'no-store',Vary:'Origin',...(origins.includes(origin)?{'Access-Control-Allow-Origin':origin}:{})}
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers})
 if(origin && !origins.includes(origin))return reply({error:'不允许的网站来源'},403)
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}})
 if(request.method!=='POST')return reply({error:'Method not allowed'},405)
 try{
  const auth=request.headers.get('Authorization')||''
  if(!auth.startsWith('Bearer '))return reply({error:'请先登录'},401)
  const client=createClient(url,Deno.env.get('APP_SUPABASE_PUBLISHABLE_KEY')||'sb_publishable_1cZJTMWbytQQqwrH9fdshg_GjE2EJV0',{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error}=await client.auth.getUser(auth.slice(7))
  if(error || !user)return reply({error:'登录已过期，请重新登录'},401)
  const member=await client.from('members').select('id').eq('id',user.id).maybeSingle()
  if(!member.data)return reply({error:'你不属于这个双人空间'},403)
  if(!config.secret || !config.accessKey)return reply({error:'语音存储尚未配置'},503)
  const body=await request.json()
  if(body.action==='upload'){
   if(!validVoice(body.contentType,body.size,body.duration) || [body.photoId,body.entryId,body.replyId].filter(Boolean).length!==1)return reply({error:'请选择一份记录，每段语音最多 3 分钟、8MB'},400)
   voiceObjectKey(user.id,body.id)
   const existing=await client.from('voice_notes').select('*').eq('id',body.id).maybeSingle()
   if(existing.error)throw existing.error
   const row={id:body.id,owner_id:user.id,photo_id:body.photoId||null,entry_id:body.entryId||null,...(body.replyId?{reply_id:body.replyId}:{}),content_type:voiceType(body.contentType),size:body.size,duration:body.duration}
   if(existing.data){for(const key of Object.keys(row))if(existing.data[key]!==row[key as keyof typeof row])return reply({error:'重试录音与原记录不一致'},409);if(existing.data.ready)return reply({id:body.id,ready:true})}
   const allowed=body.replyId?await client.rpc('can_record_photo_reply',{p_reply:body.replyId}):await client.rpc('can_edit_voice_target',{photo:body.photoId||null,entry:body.entryId||null})
   if(allowed.error || !allowed.data)return reply({error:'无权为这份记录添加语音'},403)
   if(!existing.data){const inserted=await client.from('voice_notes').insert(row);if(inserted.error)throw inserted.error}
   return reply({id:body.id,upload:await uploadPolicy(config,voiceObjectKey(user.id,body.id),row.content_type,row.size)})
  }
  if(body.action==='finalize'){
   const {data:note,error}=await client.from('voice_notes').select('*').eq('id',body.id).eq('owner_id',user.id).single()
   if(error || !note)return reply({error:'找不到待保存的语音'},404)
   const result=await verifyVoiceObject(config,note,{fetcher:ossFetch,attempts:2,timeoutMs:8000})
   if(!result.ok){
    const transient=result.reason==='timeout'||result.reason==='network'||result.status>=500||result.status===429
    const forwarded=new URL(request.url).searchParams.get('ossFallback')==='1'
    // Retry through a different official region, retaining the user's verified JWT.
    // No service key is forwarded and the destination repeats all record checks.
    if(transient && !forwarded && Deno.env.get('SB_REGION')!=='ap-southeast-1'){
     try{
      const fallback=await fetch(`${url}/functions/v1/voice-access?forceFunctionRegion=ap-southeast-1&ossFallback=1`,{method:'POST',headers:{Authorization:auth,apikey:Deno.env.get('APP_SUPABASE_PUBLISHABLE_KEY')||'sb_publishable_1cZJTMWbytQQqwrH9fdshg_GjE2EJV0','Content-Type':'application/json'},body:JSON.stringify({action:'finalize',id:note.id}),signal:AbortSignal.timeout(30000)})
      const data=await fallback.json()
      if(fallback.ok && data.ok)return reply({ok:true})
      if(data.error)return reply({error:data.error},fallback.status)
     }catch{/* Report the original verified failure, never silently mark ready. */}
    }
    console.error('voice verification failed',{reason:result.reason,status:result.status,region:Deno.env.get('SB_REGION')})
    const message=result.reason==='timeout'||result.reason==='network'?'录音已上传，但云端连接 OSS 验证超时。请保留窗口，直接重试保存，无需重录':result.reason==='size'?'录音已上传，但文件大小不匹配，请重试保存':result.reason==='type'?'录音格式验证不匹配，请重试保存':`OSS 语音验证返回 HTTP ${result.status}，请检查存储访问权限后重试`
    return reply({error:message},result.reason==='timeout'||result.reason==='network'?504:409)
   }
   const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
   const saved=await admin.rpc('complete_voice_note',{voice_id:note.id,actor:user.id})
   if(saved.error)throw saved.error
   return reply({ok:true})
  }
  if(body.action==='read'){
   const {data:note,error}=await client.from('voice_notes').select('*').eq('ready',true).is('deleted_at',null).eq('id',body.id).single()
   if(error || !note)return reply({error:'语音不存在或无权收听'},404)
   return reply({url:await signedRead(config,voiceObjectKey(note.owner_id,note.id))})
  }
  return reply({error:'无效操作'},400)
 }catch(error){console.error('voice-access failed',error instanceof Error?error.name:'request error');return reply({error:'语音请求失败，请检查网络或后台配置后重试'},500)}
})
