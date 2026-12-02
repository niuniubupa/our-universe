import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Heart, KeyRound, LoaderCircle, LockKeyhole, Mail, Sparkles } from 'lucide-react'
import { explain, supabase } from './lib'
import './login-page.css'
import './memory-login.css'
import './login-mosaic.css'
import { LoginCollage } from './LoginCollage'
import { CoupleSticker } from './CoupleSticker'

export function LoginPage({ onError }: { onError: (s:string)=>void }) {
  const [busy,setBusy]=useState(false)
  const [visible,setVisible]=useState(false)
  const [caps,setCaps]=useState(false)
  const [motionPaused,setMotionPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(busy)return
    const form=new FormData(event.currentTarget)
    setBusy(true);onError('')
    try {
      const {error}=await supabase.auth.signInWithPassword({email:String(form.get('email')).trim(),password:String(form.get('password'))})
      if(error)throw error
    }catch(error){onError(explain(error))}finally{setBusy(false)}
  }
  return <div className="welcome-page memory-login">
    <LoginCollage onMotionChange={setMotionPaused}/>
    <header className="welcome-header"><a href="#" onClick={e=>e.preventDefault()} aria-label="我们的小宇宙"><span className="welcome-logo"><Sparkles size={23}/></span><span>我们的小宇宙<small>OUR LITTLE UNIVERSE</small></span></a><span className="welcome-only"><LockKeyhole size={13}/> 只属于我们的地方</span></header>
    <main className="welcome-main">
      <div className="memory-login-intro"><span>OUR DAYS, OUR STORIES</span><h1>每一帧，都是我们。</h1><p>把日常珍藏，把喜欢慢慢说。</p></div>
      <div className="memory-login-stage"><CoupleSticker paused={motionPaused} className="login-couple-sticker"/>
      <section className="welcome-card" aria-labelledby="welcome-title"><div className="welcome-card-symbol"><Heart size={24}/></div><span className="welcome-card-kicker">JUST YOU & ME</span><h2 id="welcome-title">欢迎回家。</h2><p className="welcome-card-copy">打开只属于我们的时光。</p>
        <form onSubmit={submit}>
          <label className="welcome-label" htmlFor="welcome-email">你的邮箱</label><div className="welcome-field"><Mail size={17}/><input id="welcome-email" type="email" name="email" autoComplete="username" inputMode="email" placeholder="输入登录邮箱" required disabled={busy}/></div>
          <label className="welcome-label" htmlFor="welcome-password">密码</label><div className="welcome-field"><KeyRound size={17}/><input id="welcome-password" type={visible?'text':'password'} name="password" autoComplete="current-password" placeholder="输入你的密码" required disabled={busy} onKeyUp={e=>setCaps(e.getModifierState('CapsLock'))} onBlur={()=>setCaps(false)}/><button type="button" className="welcome-eye" aria-label={visible?'隐藏密码':'显示密码'} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          {caps && <p className="welcome-caps" role="status">大写锁定已开启</p>}
          <button className="welcome-submit" disabled={busy} type="submit">{busy?<><LoaderCircle size={18} className="welcome-spinner"/> 正在打开我们的小家…</>:<>回到我们的小家 <Heart size={16}/></>}</button>
        </form>
        <div className="welcome-divider"><span/><Heart size={11}/><span/></div><p className="welcome-secure"><LockKeyhole size={13}/> 两个账号，一份只有我们懂的日常。</p><details className="welcome-help"><summary>忘记钥匙了？</summary><p>请联系小家项目持有人，在 Supabase 后台协助重置密码。</p></details>
      </section></div>
    </main><footer className="welcome-footer"><span>慢慢相爱，好好生活。</span><span>YOU ARE MY FAVORITE STORY.</span></footer>
  </div>
}
