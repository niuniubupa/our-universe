import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@7'

const url = Deno.env.get('SUPABASE_URL')!
const schedulerSecret = Deno.env.get('MAIL_CRON_SECRET') || ''
const smtpUser = Deno.env.get('SMTP_USER') || ''
const smtpPassword = Deno.env.get('SMTP_PASSWORD') || ''
const site = Deno.env.get('APP_SITE_URL') || 'https://niuniubupa.github.io/our-universe/'
const origins = (Deno.env.get('ALLOWED_ORIGINS') || 'https://niuniubupa.github.io').split(',').map(s=>s.trim())
const admin = createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})

Deno.serve(async request => {
  const origin=request.headers.get('origin') || ''
  const headers={ 'Content-Type':'application/json', 'Cache-Control':'no-store',Vary:'Origin',...(origins.includes(origin)?{'Access-Control-Allow-Origin':origin}:{}) }
  const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers})
  if(origin && !origins.includes(origin)) return reply({error:'来源不允许'},403)
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}})
  if(request.method!=='POST') return reply({error:'Method not allowed'},405)
  const cron=schedulerSecret && request.headers.get('x-mail-cron-secret')===schedulerSecret
  let userId:string|undefined
  if(!cron) {
    const token=(request.headers.get('authorization') || '').replace(/^Bearer /,'')
    const {data,error}=await admin.auth.getUser(token)
    if(error || !data.user) return reply({error:'请先登录'},401)
    const {data:member,error:memberError}=await admin.from('members').select('id').eq('id',data.user.id).maybeSingle()
    if(memberError) return reply({error:`邮件后台读取成员失败（${memberError.code}），请检查后台数据库读取权限`},500)
    if(!member) return reply({error:'非小家成员'},403)
    userId=data.user.id
  }
  if(!smtpUser || !smtpPassword) return reply({error:'邮件尚未启用：请在后台填写 QQ 发信邮箱和 SMTP 授权码'},503)
  try {
    const body=await request.json().catch(()=>({}))
    // A logged-in user can only request ONE test to their OWN verified login email.
    if(!cron && body.action!=='test') return reply({error:'无权执行定时派送'},403)
    if(!cron) {
      const {data}=await admin.auth.admin.getUserById(userId!)
      if(!data.user?.email || !data.user.email_confirmed_at) return reply({error:'请先确认登录邮箱'},400)
      const key=`test:${userId}:${Math.floor(Date.now()/600000)}`
      const {error}=await admin.from('notification_outbox').insert({recipient_id:userId,kind:'messages',dedupe_key:key,state:'processing',attempts:1,locked_at:new Date().toISOString()})
      if(error) return error.code==='23505' ? reply({error:'每 10 分钟可发一封测试邮件，请稍后重试'},429) : reply({error:`创建测试任务失败（${error.code}），请检查后台通知队列权限`},500)
      try {
        await send(data.user.email,'小宇宙的第一封问候','这是一封由你主动请求的测试邮件。以后重要的悄悄话和约定，会从这里轻轻提醒你。')
        await admin.from('notification_outbox').update({state:'sent',sent_at:new Date().toISOString()}).eq('dedupe_key',key)
        return reply({ok:true,message:'测试邮件已交给发信服务，请检查收件箱和垃圾箱'})
      } catch { await admin.from('notification_outbox').update({state:'failed'}).eq('dedupe_key',key); return reply({error:'发信失败，请检查 QQ SMTP 授权码、465 端口连接和邮箱发信限制'},502) }
    }
    const {data:jobs,error}=await admin.rpc('claim_home_emails')
    if(error) throw error
    let sent=0
    for(const job of jobs || []) {
      const {data:preferences,error:preferenceError}=await admin.from('notification_preferences').select('*').eq('user_id',job.recipient_id).maybeSingle()
      if(preferenceError) throw preferenceError
      const {data:account,error:accountError}=await admin.auth.admin.getUserById(job.recipient_id)
      if(accountError) throw accountError
      let eligible=Boolean(preferences?.[job.kind] && account.user?.email && account.user?.email_confirmed_at)
      if(job.dedupe_key.startsWith('test:')) eligible=false
      if(job.kind!=='messages') {
        const {data:entry,error:entryError}=await admin.from('entries').select('private,deleted_at,done,event_date,kind').eq('id',job.source_id).maybeSingle()
        if(entryError) throw entryError
        eligible=eligible && Boolean(entry && !entry.private && !entry.deleted_at)
        if(job.kind==='plans') eligible=eligible && Boolean(entry && !entry.done && entry.event_date===job.plan_date)
      }
      if(!eligible) { await admin.from('notification_outbox').update({state:'cancelled'}).eq('id',job.id); continue }
      try {
        const subject=job.kind==='messages'?'有一份悄悄话，等你回来读':job.kind==='diaries'?'对方写下了一段新的日常':'别忘了，我们说好的那件事'
        const text=job.kind==='messages'?'对方给你留下了新消息。这段时间的消息已合并提醒，回小宇宙慢慢读吧。':job.kind==='diaries'?'有一篇新的共享日记，想和你一起读。':`有一项约定的日期是 ${job.plan_date}。回小宇宙看看你们的计划吧。`
        await send(account.user!.email!,subject,text)
        await admin.from('notification_outbox').update({state:'sent',sent_at:new Date().toISOString()}).eq('id',job.id)
        sent++
      } catch {
        await admin.from('notification_outbox').update({state:job.attempts>=3?'failed':'pending',due_at:new Date(Date.now()+15*60000).toISOString()}).eq('id',job.id)
      }
    }
    return reply({ok:true,sent})
  } catch { return reply({error:'邮件任务处理失败，请检查后台配置'},500) }
})

async function send(to:string,subject:string,text:string) {
  const transport=nodemailer.createTransport({host:'smtp.qq.com',port:465,secure:true,auth:{user:smtpUser,pass:smtpPassword},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000})
  try { await transport.sendMail({from:{name:'我们的小宇宙',address:smtpUser},to,subject:`♡ ${subject}`,text:`${text}\n\n回到我们的小宇宙：\n${site}\n\n这封邮件不包含聊天或日记正文。你可以在“小家设置 → 邮箱提醒”关闭通知。`}) }
  finally { transport.close() }
}
