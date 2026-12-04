import {useEffect,useState,useSyncExternalStore} from 'react'
import {Download,RefreshCw,ShieldCheck,Smartphone,WifiOff,X} from 'lucide-react'
import {pwaSnapshot,subscribePwa,installPwa,checkPwaUpdate,applyPwaUpdate} from './pwa'
import {clearPhotoCache} from './lib'
export function PwaNotices(){
 const state=useSyncExternalStore(subscribePwa,pwaSnapshot),[dismissed,setDismissed]=useState(false)
 useEffect(()=>{if(state.updateAvailable)setDismissed(false)},[state.updateAvailable])
 if(!state.online)return <div className="pwa-banner pwa-offline" role="status"><WifiOff size={16}/><span>当前离线 · 登录与同步需联网</span></div>
 if(!state.updateAvailable||dismissed)return null
 return <div className="pwa-banner" role="status"><span>小宇宙有新版本了</span><button onClick={applyPwaUpdate}>更新并打开</button><button aria-label="稍后更新" onClick={()=>setDismissed(true)}><X size={16}/></button>{state.status&&<small>{state.status}</small>}</div>
}
export function PwaSettings(){
 const state=useSyncExternalStore(subscribePwa,pwaSnapshot),[help,setHelp]=useState(false),[message,setMessage]=useState('')
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 async function install(){if(!state.canInstall){setHelp(value=>!value);return}try{await installPwa()}catch{setMessage('暂未能打开安装窗口，可以通过浏览器菜单添加到桌面。');setHelp(true)}}
 return <section className="panel settings-panel pwa-settings"><header className="pwa-settings-heading"><img src={import.meta.env.BASE_URL+'pwa/icon-192.png'} alt="小宇宙应用图标" width="56" height="56"/><div><h2><Smartphone size={19}/>手机里的小宇宙</h2><span>{state.installed?'已添加到桌面':state.ready?'安装版已准备好':'正在准备安装版'}</span></div></header><p>把我们的小家放到手机桌面，打开更方便。页面和封面会保存在本机，照片继续使用共享缓存。</p><div className="pwa-actions">{!state.installed&&<button className="button" onClick={()=>void install()}><Download size={17}/>{state.canInstall?'安装到桌面':'查看安装方法'}</button>}<button className="button secondary" disabled={state.checking} onClick={()=>void checkPwaUpdate()}><RefreshCw size={16}/>{state.checking?'正在检查…':'检查更新'}</button>{state.updateAvailable&&<button className="button" onClick={applyPwaUpdate}>更新并重新打开</button>}</div>{help&&<div className="pwa-install-help"><strong>{ios?'苹果手机':'安卓手机'}</strong><p>{ios?'请用 Safari 打开网站，点击“分享”，选择“添加到主屏幕”，再点击“添加”。如果看到“作为网页 App 打开”，请保持开启。':'请在 Chrome、Edge 等支持的浏览器里打开网站，点击浏览器菜单，选择“安装应用”或“添加到主屏幕”。'}</p><small>微信等应用内的浏览器可先选择“在浏览器中打开”。添加后，从桌面的小宇宙图标进入。</small></div>}{(message||state.status)&&<p role="status">{message||state.status}</p>}<small className="pwa-note">断网时可以打开已准备的封面和界面；登录、上传和同步仍需联网。新版由你点击后再切换。</small></section>
}
function sizeText(bytes:number|undefined){if(bytes===undefined)return '暂时无法读取';return bytes<1024*1024?`${Math.round(bytes/1024)} KB`:`${(bytes/1024/1024).toFixed(1)} MB`}
export function CacheSettings(){
 const [usage,setUsage]=useState<number>(),[persistent,setPersistent]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 async function inspect(){try{const estimate=await navigator.storage?.estimate?.();setUsage(estimate?.usage);setPersistent(navigator.storage?.persisted?await navigator.storage.persisted():null)}catch{}}
 useEffect(()=>{void inspect()},[])
 async function retain(){setBusy(true);try{const granted=await navigator.storage?.persist?.();setPersistent(Boolean(granted));setMessage(granted?'已允许尽量保留本机缓存。':'浏览器暂未批准长期保留，现有缓存仍可正常使用。')}catch{setMessage('暂时无法申请保留缓存，请稍后再试。')}finally{setBusy(false)}}
 async function clear(){setBusy(true);try{await clearPhotoCache();await inspect();setMessage('照片预览和目录缓存已清理，应用页面与封面仍保留。')}catch{setMessage('暂时没能完成清理，请稍后再试。')}finally{setBusy(false)}}
 return <section className="panel settings-panel pwa-settings"><h2><ShieldCheck size={19}/>本机缓存</h2><div className="pwa-storage"><div><span>本站存储占用（估算）</span><strong>{sizeText(usage)}</strong></div><div><span>缓存保留状态</span><strong>{persistent===null?'由浏览器管理':persistent?'已允许保留':'按浏览器默认规则'}</strong></div></div><p>照片预览按需保存并限制占用，首页、相册和日记可以复用。原图下载和视频文件不会整段自动缓存。</p><div className="pwa-actions">{persistent===false&&<button className="button secondary" disabled={busy} onClick={()=>void retain()}>尽量保留缓存</button>}<button className="button secondary" disabled={busy} onClick={()=>void clear()}>{busy?'正在处理…':'清理照片缓存'}</button><button className="text-button" disabled={busy} onClick={()=>void inspect()}>刷新占用</button></div><small className="pwa-note">清理本机缓存不影响云端照片。缓存不是备份，系统或你手动清理后，会在联网时重新准备。</small>{message&&<p role="status">{message}</p>}</section>
}
