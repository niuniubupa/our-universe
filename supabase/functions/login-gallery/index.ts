import {createClient} from 'npm:@supabase/supabase-js@2'
import {objectKey,signedRead} from '../_shared/oss.mjs'
import {readLoginHistory,sampleLoginHistory} from '../_shared/login-history.mjs'

// ONLY photos deliberately selected for login-page display are eligible.
// No diary text, photo captions or original files are exposed.
const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const config={bucket:'our-universe-photos-us',host:'https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com',accessKey:Deno.env.get('OSS_ACCESS_KEY_ID') || '',secret:Deno.env.get('OSS_ACCESS_KEY_SECRET') || ''}
const origins=(Deno.env.get('ALLOWED_ORIGINS') || 'https://niuniubupa.github.io').split(',').map(s=>s.trim())
Deno.serve(async request=>{
 const origin=request.headers.get('origin') || ''
 const headers={'Content-Type':'application/json','Cache-Control':'no-store',Vary:'Origin',...(origins.includes(origin)?{'Access-Control-Allow-Origin':origin}:{})}
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{headers,status})
 if(origin && !origins.includes(origin))return reply({error:'来源不允许'},403)
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}})
 if(request.method!=='POST')return reply({error:'Method not allowed'},405)
 // Fail closed even after deployment until the owner approves this use.
 if(Deno.env.get('PUBLIC_LOGIN_GALLERY_ENABLED')!=='true')return reply({photos:[]})
 if(!config.secret || !config.accessKey)return reply({error:'展示服务尚未配置'},503)
 try{
  const history=await readLoginHistory(async(cursor:string|null,size:number)=>{
   let query=client.from('photos').select('id,owner_id,created_at').eq('login_visible',true).eq('ready',true).is('deleted_at',null).order('id',{ascending:true}).limit(size)
   if(cursor)query=query.gt('id',cursor)
   const {data,error}=await query
   if(error)throw error
   return data||[]
  })
  const photos=await Promise.all(sampleLoginHistory(history).map(async(photo:{id:string;owner_id:string})=>({id:photo.id,url:await signedRead(config,objectKey(photo.owner_id,photo.id,'preview'))})))
  return reply({photos})
 }catch{return reply({error:'展示照片暂时无法读取'},500)}
})
