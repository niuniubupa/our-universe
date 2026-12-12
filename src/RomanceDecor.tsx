import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {Heart,Sparkles} from 'lucide-react'
import './romance-decor.css'
import {giftPose,giftStage,oppositePerson,touchingDecor,type DecorPerson,type DecorGift,type DecorRect,type DecorInteraction} from './decor-interaction'
import {decorSide,initialDecorPoints,nextDecorPoint,theatreFrame,separatedDecorPoint,type DecorPoint} from './decor-wander'
import {petStage,petRoute,nearbyOwner,petVisitDelay,createPetVisit,type PetTask,type PetName} from './pet-interaction'
import './pet-interaction.css'
import {advanceDecorMotion,type DecorMotion} from './decor-motion'

const moments={night:'夜晚的萤火虫',rain:'雨天的小伞和细雨',birthday:'生日蛋糕',anniversary:'纪念日烟花与拥抱',camera:'30 天没上传时，小猫带来相机'}
type Preferences={visible:boolean;motion:boolean}&Partial<Record<keyof typeof moments,boolean>>
// Start the new decoration experience enabled, including devices with older settings.
const key='our-universe-decoration-v2'
function readPreferences():Preferences{
 try{const value=JSON.parse(localStorage.getItem(key)||'null');return {visible:value?.visible!==false,motion:value?.motion!==false,night:value?.night!==false,rain:value?.rain===true,birthday:value?.birthday!==false,anniversary:value?.anniversary!==false,camera:value?.camera!==false}}catch{return {visible:true,motion:true}}
}
export function usePreferences(){
 const [preferences,setPreferences]=useState(readPreferences)
 useEffect(()=>{const sync=()=>setPreferences(readPreferences());window.addEventListener('romance-decoration-change',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('romance-decoration-change',sync);window.removeEventListener('storage',sync)}},[])
 function update(value:Preferences){try{localStorage.setItem(key,JSON.stringify(value))}catch{}setPreferences(value);window.dispatchEvent(new Event('romance-decoration-change'))}
 return [preferences,update] as const
}
const stickers=[
 {name:'boy',column:0,row:0}, {name:'girl',column:1,row:0},
 {name:'cat',column:2,row:0},{name:'dog',column:0,row:1},
 {name:'roses',column:1,row:1},{name:'letter',column:2,row:1},
]

function Wanderer({name,index,paused,children}:{name:string;index:number;paused:boolean;children:React.ReactNode}){
 const element=useRef<HTMLDivElement>(null)
 const held=useRef(false)
 const side=useRef<'left'|'right'>(decorSide(name,index))
 // This is the actual painted position, never a future CSS transition destination.
 const point=useRef<DecorPoint|undefined>(undefined)
 const motion=useRef<DecorMotion|null>(null)
 useLayoutEffect(()=>{
  const node=element.current,parent=node?.parentElement
  if(!node||!parent)return
  let timer:ReturnType<typeof setTimeout>|undefined,frame:number|undefined,last:number|undefined
  function paint(){if(point.current){node!.style.transform=`translate3d(${point.current.x}px,${point.current.y}px,0)`;node!.style.visibility='visible'}}
  function travel(to:DecorPoint,duration:number){if(point.current)motion.current={from:{...point.current},to,elapsed:0,duration}}
  function move(){
   if(held.current||!point.current)return
   travel(nextDecorPoint(parent!.clientWidth,parent!.clientHeight,node!.offsetWidth,node!.offsetHeight,side.current,Math.random,point.current),7000+Math.random()*5000)
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(()=>{move();schedule()},7500+Math.random()*5500)}
  function tick(now:number){
   if(!held.current&&motion.current){
    const result=advanceDecorMotion(motion.current,last===undefined?0:now-last)
    point.current=result.point;motion.current=result.motion;paint()
   }
   last=now;frame=requestAnimationFrame(tick)
  }
  function measure(){
   if(parent!.clientWidth<=0||parent!.clientHeight<=0)return
   if(!point.current){
    const items=Array.from(parent!.querySelectorAll<HTMLElement>('.decor-wander')).map(item=>({index:Number(item.dataset.actorIndex),width:item.offsetWidth,height:item.offsetHeight,side:decorSide(item.dataset.decorName||'',Number(item.dataset.actorIndex))}))
    point.current=initialDecorPoints(parent!.clientWidth,parent!.clientHeight,items).get(index)
   }else if(!held.current){
    const p=point.current
    const x=Math.max(0,Math.min(parent!.clientWidth-node!.offsetWidth,p.x)),y=Math.max(0,Math.min(parent!.clientHeight-node!.offsetHeight,p.y))
    if(x!==p.x||y!==p.y){point.current={x,y};motion.current=null}
   }
   paint()
  }
  function command(event:Event){
   const detail=(event as CustomEvent).detail;if(detail.name!==name)return
   if(detail.action==='hold'){held.current=true;motion.current=null;clearTimeout(timer)}
   else if(detail.action==='deliver'){
    side.current=name==='boy'||name==='girl'?decorSide(name,index):detail.side
    motion.current=null;point.current={x:detail.x,y:detail.y};paint()
   }else{
    held.current=false
    if(detail.away){side.current=detail.away.x<parent!.clientWidth/2?'left':'right';travel(detail.away,2000)}
    if(!paused)schedule()
   }
  }
  parent.addEventListener('decor-command',command)
  const observer=new ResizeObserver(measure);measure();observer.observe(parent)
  if(!paused){frame=requestAnimationFrame(tick);if(!held.current)schedule()}
  return()=>{parent.removeEventListener('decor-command',command);observer.disconnect();clearTimeout(timer);if(frame!==undefined)cancelAnimationFrame(frame)}
 },[paused])
 return <div ref={element} data-actor-index={index} data-decor-name={name} className={'decor-wander wander-'+name} style={{transition:'none',visibility:point.current?'visible':'hidden','--actor-index':index} as CSSProperties}>{children}</div>
}

export function RomanceDecor({page,quiet=false}:{page:string;quiet?:boolean}){
 const [preferences]=usePreferences()
 const layer=useRef<HTMLDivElement>(null)
 const [interaction,setInteraction]=useState<DecorInteraction|null>(null)
 const action=useRef<DecorInteraction|null>(null)
 const petAction=useRef<PetTask|null>(null)
 const petTime=useRef(0)
 const nextVisit=useRef(petVisitDelay())
 const [petTask,setPetTask]=useState<PetTask|null>(null)
 const actionTime=useRef(0)
 const cooldown=useRef<Record<string,number>>({})
 const [offscreen,setOffscreen]=useState(()=>document.hidden)
 const [reduce,setReduce]=useState(()=>window.matchMedia('(prefers-reduced-motion:reduce)').matches)
 const [frame,setFrame]=useState(0)
 const elapsed=useRef(0)
 const paused=!preferences.motion||quiet||offscreen||reduce
 useEffect(()=>{
  if(preferences.visible)return
  action.current=null;petAction.current=null;actionTime.current=0;petTime.current=0;setInteraction(null);setPetTask(null)
 },[preferences.visible])
 useEffect(()=>{const visibility=()=>setOffscreen(document.hidden);document.addEventListener('visibilitychange',visibility);const media=window.matchMedia('(prefers-reduced-motion:reduce)');const change=()=>setReduce(media.matches);media.addEventListener('change',change);return()=>{document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',change)}},[])
 useEffect(()=>{if(paused||!preferences.visible)return;const timer=setInterval(()=>{elapsed.current+=.5;setFrame(theatreFrame(elapsed.current))},500);return()=>clearInterval(timer)},[paused,preferences.visible,page])
 useEffect(()=>{
  if(paused||!preferences.visible)return
  const root=layer.current;if(!root)return
  const command=(detail:Record<string,unknown>)=>root.dispatchEvent(new CustomEvent('decor-command',{detail}))
  const rect=(name:string):DecorRect|undefined=>{
   const node=root.querySelector<HTMLElement>(`[data-decor-name="${name}"]`)
   if(!node || node.offsetWidth===0 || getComputedStyle(node).visibility==='hidden')return
   const bounds=root.getBoundingClientRect(),r=node.getBoundingClientRect()
   return {x:r.left-bounds.left,y:r.top-bounds.top,width:r.width,height:r.height}
  }
  const releaseAway=(name:string)=>{
   const item=rect(name),people=[rect('boy'),rect('girl')].filter((r):r is DecorRect=>Boolean(r))
   const away=item?separatedDecorPoint(root.clientWidth,root.clientHeight,item,item.x<root.clientWidth/2?'left':'right',people):undefined
   command({name,action:'release',away})
  }
  let last=performance.now()
  const timer=setInterval(()=>{
   const now=performance.now(),delta=Math.min(300,now-last);last=now
   const task=petAction.current
   if(task){
    petTime.current+=delta
    const stage=petStage(petTime.current,task.kind)
    if(stage==='done'){
     for(const name of[task.pet,...(task.kind==='play'?[task.pet==='cat'?'dog':'cat']:[])]){
      // Hand the visible travelling copy's real position back to the idle actor.
      // Timer ticks and CSS animation frames do not finish at exactly the same instant.
      const courier=root.querySelector<HTMLElement>(`.pet-courier[data-pet="${name}"]`)
      if(courier){const r=courier.getBoundingClientRect(),b=root.getBoundingClientRect();command({name,action:'deliver',x:r.left-b.left,y:r.top-b.top,side:r.left-b.left<root.clientWidth/2?'left':'right'})}
      // Commit the new anchor while still locked before enabling movement again.
      releaseAway(name)
     }
     if((task.kind==='delivery'||task.kind==='petting')&&!action.current)for(const name of[task.owner,task.gift])if(name)command({name,action:'release'})
     cooldown.current.pets=Date.now()+18000;nextVisit.current=petVisitDelay();petAction.current=null;setPetTask(null)
    }else if(stage!==task.stage){
     const next={...task,stage};petAction.current=next;setPetTask(next)
     if(stage==='offer'&&task.kind==='delivery'&&task.gift&&task.owner){
      const receiver=oppositePerson(task.owner),to=rect(receiver)
      if(to){
       const nextGift:DecorInteraction={item:task.gift,sender:task.owner,receiver,from:task.destination,to,stage:'show',sequence:Date.now()}
       for(const name of[task.owner,receiver,task.gift])command({name,action:'hold'})
       action.current=nextGift;actionTime.current=0;setInteraction(nextGift)
      }
     }
    }
   }
   const current=action.current
   if(current){
    actionTime.current+=delta
    const stage=giftStage(actionTime.current,current.item)
    if(stage==='done'){
     for(const name of[current.sender,current.receiver])command({name,action:'release'})
     releaseAway(current.item)
     cooldown.current[current.item]=Date.now()+16000;action.current=null;setInteraction(null)
    }else if(stage!==current.stage){
     const next={...current,stage};action.current=next;setInteraction(next)
     if(stage==='receive'){
      const item=root.querySelector<HTMLElement>(`[data-decor-name="${current.item}"]`)
      const width=item?.offsetWidth||60,height=item?.offsetHeight||80
      const x=Math.max(0,Math.min(root.clientWidth-width,current.to.x+(current.to.width-width)/2))
      const y=Math.max(0,Math.min(root.clientHeight-height,current.to.y+current.to.height-height*.3))
      command({name:current.item,action:'deliver',side:current.receiver==='boy'?'left':'right',x,y})
     }
    }
    return
   }
   if(petAction.current)return
   if((cooldown.current.pets||0)<=Date.now()){
    const cat=rect('cat'),dog=rect('dog'),boy=rect('boy'),girl=rect('girl')
    if(cat&&dog&&touchingDecor(cat,dog)){
     const next:PetTask={kind:'play',pet:'cat',home:cat,otherHome:dog,destination:{...cat,x:(cat.x+dog.x)/2,y:(cat.y+dog.y)/2},stage:'approach',sequence:Date.now()}
     for(const name of['cat','dog'])command({name,action:'hold'})
     petAction.current=next;petTime.current=0;setPetTask(next);return
    }
    if(boy&&girl)for(const pet of['cat','dog'] as PetName[])for(const gift of['roses','letter'] as const){
     const home=rect(pet),item=rect(gift)
     if(!home||!item||(cooldown.current[gift]||0)>Date.now()||!touchingDecor(home,item))continue
     const owner=nearbyOwner(home,boy,girl),destination=owner==='boy'?boy:girl
     const next:PetTask={kind:'delivery',pet,gift,owner,home,destination,stage:'approach',sequence:Date.now()}
     for(const name of[pet,gift,owner])command({name,action:'hold'})
     petAction.current=next;petTime.current=0;setPetTask(next);return
    }
   }
   for(const person of ['boy','girl'] as DecorPerson[]){
    const personRect=rect(person),receiver=oppositePerson(person),receiverRect=rect(receiver)
    if(!personRect||!receiverRect)continue
    for(const item of['roses','letter'] as DecorGift[]){
     if((cooldown.current[item]||0)>Date.now())continue
     const itemRect=rect(item)
     if(!itemRect||!touchingDecor(personRect,itemRect))continue
     const next:DecorInteraction={item,sender:person,receiver,from:personRect,to:receiverRect,stage:'show',sequence:Date.now()}
     for(const name of[person,receiver,item])command({name,action:'hold'})
     action.current=next;actionTime.current=0;setInteraction(next);return
    }
   }
   // Visits are occasional deliberate runs, not retriggered by touching a person.
   nextVisit.current=Math.max(0,nextVisit.current-delta)
   if(nextVisit.current===0&&(cooldown.current.pets||0)<=Date.now()){
    const cat=rect('cat'),dog=rect('dog'),boy=rect('boy'),girl=rect('girl')
    if(cat&&dog&&boy&&girl){
     const next=createPetVisit(cat,dog,boy,girl)
     for(const name of[next.pet,next.owner])if(name)command({name,action:'hold'})
     petAction.current=next;petTime.current=0;nextVisit.current=petVisitDelay();setPetTask(next)
    }
   }
  },120)
  return()=>clearInterval(timer)
 },[paused,preferences.visible,page])
 const pose=(reduce||!preferences.motion)?7:frame
 if(!preferences.visible)return null
 return <div ref={layer} className={'romance-decor romance-roaming '+(paused?'decor-still ':'')+(quiet?'decor-quiet':'')} data-page={page} style={{'--decor-sheet':`url("${import.meta.env.BASE_URL}assets/romance-stickers.png")`,'--motion-sheet':`url("${import.meta.env.BASE_URL}assets/romance-motion-v2.png")`,'--interaction-sheet':`url("${import.meta.env.BASE_URL}assets/romance-interactions.png")`} as CSSProperties} aria-hidden="true">
  {stickers.map((sticker,index)=>{
   const acting=interaction && ((interaction.stage==='show' && interaction.sender===sticker.name)||(interaction.stage==='receive' && interaction.receiver===sticker.name))
   const hidden=interaction?.item===sticker.name||Boolean(petTask&&(petTask.pet===sticker.name||(petTask.kind==='play'&&(sticker.name==='cat'||sticker.name==='dog'))||(petTask.gift===sticker.name)))
   const petting=petTask?.kind==='petting'&&petTask.stage==='offer'&&petTask.owner===sticker.name
   const poseIndex=petting?giftPose(petTask!.pet,sticker.name as DecorPerson):acting?giftPose(interaction!.item,sticker.name as DecorPerson):0
   return <Wanderer key={sticker.name} name={sticker.name} index={index} paused={paused}><div className={'romance-sticker decor-'+sticker.name+(acting||petting?' actor-interacting':'')+(hidden?' gift-picked-up':'')} style={{'--decor-delay':`${-index*1.7}s`,'--sprite-x':`${sticker.column*50}%`,'--sprite-y':`${sticker.row*100}%`} as CSSProperties}>{acting||petting?<span className={'romance-sticker-art interaction-art interaction-'+(petting?petTask!.pet:interaction!.item)} style={{backgroundPosition:`${(poseIndex%4)*100/3}% ${Math.floor(poseIndex/4)*100}%`}}/>:<span className={'romance-sticker-art '+(index<2?'decor-character-frames':'')}/>}<i className="sticker-little-heart">♡</i>{petting&&<span className="interaction-caption">摸摸头，乖乖 ♡</span>}{acting && <span className="interaction-caption">{interaction!.item==='cat'||interaction!.item==='dog'?'摸摸头，乖乖 ♡':interaction!.stage==='receive'?'收到啦，好喜欢 ♡':'看，送给你的 ♡'}</span>}</div></Wanderer>
  })}
  {interaction?.stage==='travel' && <GiftFlight key={interaction.sequence} action={interaction} floor={layer.current?.clientHeight||600}/>}
  {petTask&&<PetDelivery task={petTask}/>}
  <div className="theatre-top"><div className="couple-theatre"><div className="couple-theatre-art" style={{backgroundPosition:`${(pose%4)*100/3}% ${Math.floor(pose/4+2)*100/3}%`}}/>{pose>=6 && <i className="theatre-love">♡</i>}</div></div>
  <div className="romance-dust">{Array.from({length:8},(_,index)=><i key={index} className={index%3?'decor-spark':'decor-heart'} style={{'--dust-index':index} as CSSProperties}>{index%3?'✧':'♡'}</i>)}</div>
  <div className="romance-petals">{Array.from({length:5},(_,index)=><i key={index} style={{'--petal-index':index} as CSSProperties}/>)}</div>
 </div>
}

function PetDelivery({task}:{task:PetTask}){
 const pets:PetName[]=task.kind==='play'?['cat','dog']:[task.pet]
 return <>{pets.map((pet,index)=>{
  const {home,from,to}=petRoute(task,index)
  const sticker=stickers.find(s=>s.name===pet)!
  return <div key={pet+task.sequence+task.stage} data-pet={pet} className={'pet-courier pet-courier-'+task.stage+(task.kind==='play'?' pet-play':task.kind==='petting'?' pet-petting':'')} style={{width:home.width,height:home.height,'--pet-from-x':from.x+'px','--pet-from-y':from.y+'px','--pet-to-x':to.x+'px','--pet-to-y':to.y+'px','--pet-duration':(task.kind==='play'&&task.stage==='approach'?900:2200)+'ms','--sprite-x':sticker.column*50+'%','--sprite-y':sticker.row*100+'%'} as CSSProperties}>
   <span className="pet-courier-body"><span className="romance-sticker-art"/></span>
   {task.gift&&task.stage==='approach'&&<span className={'pet-carried-gift pet-carried-'+task.gift} style={{'--sprite-x':task.gift==='roses'?'50%':'100%','--sprite-y':'100%'} as CSSProperties}><span className="romance-sticker-art"/></span>}
   {task.kind==='play'&&task.stage==='offer'&&<span className="pet-play-stars">✦ ♡ ✧</span>}
  </div>
 })}</>
}

function GiftFlight({action,floor}:{action:DecorInteraction;floor:number}){
 const pet=action.item==='cat'||action.item==='dog'
 const sticker=stickers.find(item=>item.name===action.item)!
 const size=pet?64:54,height=size*1.5
 const fromX=action.from.x+(action.from.width-size)/2,toX=action.to.x+(action.to.width-size)/2
 const fromY=action.from.y+action.from.height*(pet?.7:.45),toY=action.to.y+action.to.height*(pet?.7:.45)
 return <div className={'gift-flight '+(pet?'pet-delivery':'flower-delivery')} style={{'--from-x':`${fromX}px`,'--from-y':`${fromY}px`,'--to-x':`${toX}px`,'--to-y':`${toY}px`,'--mid-x':`${(fromX+toX)/2}px`,'--mid-y':`${Math.max(5,Math.min(fromY,toY)-120)}px`,'--floor-y':`${Math.max(0,floor-height-10)}px`,width:size,height,'--sprite-x':`${sticker.column*50}%`,'--sprite-y':`${sticker.row*100}%`} as CSSProperties}><span className="romance-sticker-art"/><i>♡</i></div>
}

export function DecorationSettings(){
 const [preferences,update]=usePreferences()
 return <section className="panel settings-panel decoration-settings"><h2><Sparkles size={19}/> 小家的浪漫氛围</h2><p>小人物歪头摆手，猫狗轻轻蹦跳，还有一段气鼓鼓到和好的小剧场。</p><label className="check-label"><input type="checkbox" checked={preferences.visible} onChange={event=>update({...preferences,visible:event.target.checked})}/>显示边角小贴纸</label><label className="check-label"><input type="checkbox" checked={preferences.motion} disabled={!preferences.visible} onChange={event=>update({...preferences,motion:event.target.checked})}/><Heart size={15}/>让小角色随机飘动、做小动作</label><details className="moment-options"><summary>首页小惊喜</summary>
   {(Object.keys(moments) as (keyof typeof moments)[]).map(name=><label className="check-label" key={name}>
    <input type="checkbox" disabled={!preferences.visible} checked={preferences[name]??name!=='rain'} onChange={e=>update({...preferences,[name]:e.target.checked})}/>{moments[name]}
   </label>)}
   <small>雨天效果手动开启，不读取位置。生日取自标题里带「生日」的约定，纪念日也会记得我们在一起的日期。</small>
  </details>
  <small>开关只保存在这台设备上。录音、写作和看照片时会暂时隐藏装饰。</small></section>
}



