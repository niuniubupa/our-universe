import {useState} from 'react'
import {LockKeyhole} from 'lucide-react'
import {loginSessionStore,explain} from './lib'
export function LoginSessionSettings(){
 const [required,setRequired]=useState(()=>loginSessionStore.requiresVerification())
 const [message,setMessage]=useState('')
 function change(value:boolean){try{loginSessionStore.setRequireLogin(value);setRequired(value);setMessage(value?'已开启，下次访问需要重新登录。':'已关闭，下次访问可直接进入，无需重复登录。')}catch(error){setMessage(explain(error))}}
 return <section className="panel settings-panel email-settings"><h2><LockKeyhole size={19}/> 登录方式</h2><label className="email-option"><input type="checkbox" role="switch" checked={required} onChange={event=>change(event.target.checked)}/><span><strong>每次访问重新登录</strong><small>{required?'开启后，点兔子进入时需要重新输入账号密码。':'已记住这台设备，点兔子后会自动进入小家；登录过期时需重新登录。'}</small></span></label><p className="muted">仅对当前浏览器生效。照片封面继续显示，照片缓存不受此开关影响。</p>{message&&<p role="status">{message}</p>}</section>
}
