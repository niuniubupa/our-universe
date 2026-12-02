import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { explain, supabase } from './lib'

export function EmailSettings({ userId, email }: { userId:string; email:string }) {
  const [preferences,setPreferences]=useState({messages:false,diaries:false,plans:false})
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [available,setAvailable]=useState(false)
  useEffect(()=>{
    let alive=true
    supabase.from('notification_preferences').select('messages,diaries,plans').eq('user_id',userId).maybeSingle().then(({data,error})=>{
      if(!alive)return
      setLoading(false)
      if(error){setMessage('通知设置未就绪，请先完成邮件数据库升级');return}
      if(data)setPreferences(data)
      setAvailable(true)
    })
    return()=>{alive=false}
  },[userId])
  async function save() {
    setBusy(true);setMessage('')
    try {
      const {error}=await supabase.from('notification_preferences').upsert({user_id:userId,...preferences})
      if(error)throw error
      setMessage('提醒偏好已保存。实际发信还需要后台授权码和定时任务配置完成。')
    } catch(e){setMessage(explain(e))}finally{setBusy(false)}
  }
  async function test() {
    setBusy(true);setMessage('')
    try {
      const {data,error}=await supabase.functions.invoke('mail-delivery',{body:{action:'test'}})
      if(error){
        let reason='测试请求失败，请检查邮件函数和后台配置'
        if(error.context instanceof Response){try{const body=await error.context.json();if(typeof body.error==='string')reason=body.error}catch{ /* gateway */ }}
        throw new Error(reason)
      }
      setMessage(data.message || data.error)
    }catch(e){setMessage(explain(e))}finally{setBusy(false)}
  }
  return <section className="panel settings-panel email-settings"><h2><Mail size={19}/> 邮箱里的小小提醒</h2><p>接收邮箱：{email}。只发给当前账号已验证的登录邮箱，邮件不包含聊天或日记正文。</p>{([['messages','有新的悄悄话','连续消息约每 5 分钟合并提醒。'],['diaries','对方写了共享日记','私人日记不会通知对方。'],['plans','我们的约定快到了','上海时间前一天、当天 09:00 后检查，已完成的不提醒。']] as const).map(([key,title,note])=><label className="email-option" key={key}><input type="checkbox" checked={preferences[key]} disabled={loading||busy||!available} onChange={e=>setPreferences(p=>({...p,[key]:e.target.checked}))}/><span><strong>{title}</strong><small>{note}</small></span></label>)}<div className="email-settings-actions"><button className="button" disabled={loading||busy||!available} onClick={()=>void save()}>保存提醒设置</button><button className="button secondary" disabled={busy||loading||!available} onClick={()=>void test()}>向我发送测试邮件</button></div><p role="status" className="muted">{message || '首次使用先完成后台发信配置，再主动发送一封测试邮件。'}</p></section>
}
