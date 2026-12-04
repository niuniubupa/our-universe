const PREFERENCE='our-universe-require-login-v1'
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
// Session bytes stay in memory unless this browser explicitly remembers login.
export class LoginSessionStore {
 private memory=new Map<string,string>()
 private requireLogin=true
 private storage:Store|undefined
 private sessionKey:string
 constructor(storage:Store|undefined,sessionKey:string){
  this.storage=storage;this.sessionKey=sessionKey
  try{this.requireLogin=storage?.getItem(PREFERENCE)!=='false'}catch{}
  if(this.requireLogin)this.removePersisted()
 }
 requiresVerification(){return this.requireLogin}
 getItem(key:string){
  if(this.memory.has(key))return this.memory.get(key)!
  if(!this.requireLogin){try{const value=this.storage?.getItem(key);if(value!=null){this.memory.set(key,value);return value}}catch{}}
  return null
 }
 setItem(key:string,value:string){this.memory.set(key,value);if(!this.requireLogin){try{this.storage?.setItem(key,value)}catch{}}}
 removeItem(key:string){this.memory.delete(key);try{this.storage?.removeItem(key)}catch{}}
 setRequireLogin(value:boolean){
  if(!this.storage)throw new Error('当前浏览器无法保存登录偏好，请检查浏览器存储设置')
  if(!value)for(const [key,data]of this.memory)this.storage.setItem(key,data)
  this.storage.setItem(PREFERENCE,String(value))
  this.requireLogin=value
  if(value)this.removePersisted()
 }
 private removePersisted(){for(const key of [this.sessionKey,this.sessionKey+'-code-verifier',this.sessionKey+'-user']){try{this.storage?.removeItem(key)}catch{}}}
}
