type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
type PwaState={installed:boolean;online:boolean;ready:boolean;canInstall:boolean;updateAvailable:boolean;checking:boolean;status:string}
let state:PwaState={installed:false,online:true,ready:false,canInstall:false,updateAvailable:false,checking:false,status:''}
const listeners=new Set<()=>void>()
let started=false,registration:ServiceWorkerRegistration|undefined,installEvent:InstallEvent|undefined,reloading=false,needsReload=false,lastCheck=0
function patch(value:Partial<PwaState>){state={...state,...value};for(const listener of listeners)listener()}
export const pwaSnapshot=()=>state
export const subscribePwa=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}}
export function isStandalone(){return matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true}
export function startPwa(){
 if(started)return;started=true;patch({installed:isStandalone(),online:navigator.onLine})
 window.addEventListener('online',()=>patch({online:true}));window.addEventListener('offline',()=>patch({online:false}))
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event as InstallEvent;patch({canInstall:true})})
 window.addEventListener('appinstalled',()=>{installEvent=undefined;patch({installed:true,canInstall:false,status:'已添加到桌面，可以从小宇宙图标打开。'})})
 matchMedia('(display-mode: standalone)').addEventListener('change',()=>patch({installed:isStandalone()}))
 if(!('serviceWorker'in navigator)||!window.isSecureContext){patch({status:'当前浏览器暂不支持安装版，可继续使用网页版。'});return}
 if(!import.meta.env.PROD)return
 let controlled=Boolean(navigator.serviceWorker.controller)
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(reloading){window.location.reload();return}
  if(controlled){needsReload=true;patch({ready:true,updateAvailable:true,status:'新版已准备好，方便时可以更新。'})}else patch({ready:true})
  controlled=true
 })
 const register=async()=>{
  try{
   registration=await navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'})
   const observe=(worker:ServiceWorker|null)=>{if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'){if(navigator.serviceWorker.controller)patch({updateAvailable:true,status:'新版已准备好。'});else patch({ready:true})}})}
   observe(registration.installing);registration.addEventListener('updatefound',()=>observe(registration!.installing))
   if(registration.waiting)patch({updateAvailable:true})
   void navigator.serviceWorker.ready.then(()=>patch({ready:true}))
   const checkWhenVisible=()=>{if(!document.hidden&&navigator.onLine&&Date.now()-lastCheck>300000){lastCheck=Date.now();void registration?.update().catch(()=>{})}}
   document.addEventListener('visibilitychange',checkWhenVisible)
  }catch{patch({status:'安装版暂未准备完成，联网后重新打开即可重试。'})}
 }
 const schedule=()=>setTimeout(()=>void register(),600)
 if(document.readyState==='complete')schedule();else window.addEventListener('load',schedule,{once:true})
}
export async function installPwa(){
 const event=installEvent;if(!event)return false
 installEvent=undefined;patch({canInstall:false})
 await event.prompt();const choice=await event.userChoice
 patch({status:choice.outcome==='accepted'?'正在添加到桌面…':'已取消安装，仍可继续使用网页版。'})
 return choice.outcome==='accepted'
}
export async function checkPwaUpdate(){
 if(!navigator.onLine){patch({status:'联网后可以检查更新。'});return}
 if(!registration){patch({status:import.meta.env.DEV?'开发预览未开启离线缓存，请使用构建后的预览版。':'应用正在准备，稍后再检查。'});return}
 patch({checking:true,status:''});lastCheck=Date.now()
 try{await registration.update();patch({updateAvailable:Boolean(registration.waiting)||needsReload,status:registration.waiting?'新版已准备好。':registration.installing?'新版正在后台准备，完成后会提示。':'已检查更新，当前版本可以继续使用。'})}catch{patch({status:'暂时无法检查更新，请稍后重试。'})}finally{patch({checking:false})}
}
export function applyPwaUpdate(){
 if(document.querySelector('[aria-modal="true"],.modal-backdrop,.is-recording')||(document.querySelector<HTMLInputElement>('.chat-compose input[name="message"]')?.value.trim())){patch({status:'请先发送或保存当前内容，并关闭编辑窗口，再更新应用。'});return}
 if(registration?.waiting){reloading=true;registration.waiting.postMessage({type:'ACTIVATE_UPDATE'})}
 else if(needsReload){reloading=true;window.location.reload()}
}
