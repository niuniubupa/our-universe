import { CachedImage, preloadPhoto } from './CachedImage'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Camera, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Photo } from './lib'
import { shuffled } from './random-photos'
import { universePosition, universeTransform, UNIVERSE_COUNT, type UniverseMode } from './photo-universe'
import './home-universe.css'
import { MemoryLayouts } from './MemoryLayouts'
import { COLLAGE_COUNT } from './memory-layout'

type Props={photos:Photo[];cover?:Photo;busy:boolean;openPhoto:(index:number)=>void;upload:()=>void}
type DisplayMode=UniverseMode|'collage'|'journey'
const modes:Array<{id:DisplayMode;label:string}>=[{id:'heart',label:'照片爱心'},{id:'wall',label:'回忆照片墙'},{id:'sphere',label:'回忆星球'},{id:'ring',label:'双环回忆'},{id:'collage',label:'心形拼贴'},{id:'journey',label:'时光穿梭'}]

function WallPhotoCard({photo,index,featured,style,pick,tabIndex,filled=false}:{photo:Photo;index:number;featured:boolean;style:CSSProperties;pick:(photo:Photo)=>void;tabIndex:number;filled?:boolean}){
 const [current,setCurrent]=useState(photo)
 const [previous,setPrevious]=useState<Photo>()
 const displayed=useRef(photo)
 useEffect(()=>{
  if(displayed.current.id===photo.id && displayed.current.url===photo.url)return
  let alive=true
  let finish:ReturnType<typeof setTimeout> | undefined
  const preload=new Image()
  preload.onload=()=>{
   if(!alive)return
   setPrevious(displayed.current.id!==photo.id?displayed.current:undefined)
   displayed.current=photo;setCurrent(photo)
   finish=setTimeout(()=>setPrevious(undefined),2000)
  }
  void preloadPhoto(photo.url || '').then(url=>{if(alive)preload.src=url})
  return()=>{alive=false;preload.onload=null;clearTimeout(finish)}
 },[photo.id,photo.url])
 return <button className="universe-photo" data-universe-index={index} data-photo-id={current.id} tabIndex={tabIndex} aria-label={(featured?'设为主照片：':'查看照片：')+(current.caption || '我们的回忆')} onClick={()=>pick(current)} style={style}><span className="universe-tile-frame">
  {filled && <CachedImage className="collage-photo-ambient" src={current.url} alt="" draggable={false}/>}
  {previous && <CachedImage className="universe-tile-previous" src={previous.url} alt=""/>}
  <CachedImage key={current.id} src={current.url} alt={current.caption || '我们的回忆'} loading={index<18?'eager':'lazy'} draggable={false}/>
 </span></button>
}

function FeaturedPhoto({photo,open}:{photo:Photo;open:(id:string)=>void}){
 const [current,setCurrent]=useState<Photo>()
 const [previous,setPrevious]=useState<Photo>()
 const displayed=useRef<Photo | undefined>(undefined)
 useEffect(()=>{
  let alive=true
  let finish:ReturnType<typeof setTimeout> | undefined
  const preload=new Image()
  preload.onload=()=>{
   if(!alive)return
   setPrevious(displayed.current?.id!==photo.id?displayed.current:undefined)
   displayed.current=photo;setCurrent(photo)
   finish=setTimeout(()=>setPrevious(undefined),1500)
  }
  void preloadPhoto(photo.url || '').then(url=>{if(alive)preload.src=url})
  return()=>{alive=false;preload.onload=null;clearTimeout(finish)}
 },[photo.id,photo.url])
 if(!current)return null
 return <button className="universe-focus" onClick={()=>open(current.id)} aria-label="打开主照片原图"><span className="universe-feature-frame">
  {previous && <CachedImage className="universe-feature-previous" src={previous.url} alt=""/>}
  <CachedImage key={current.id} src={current.url} alt={current.caption || '这一刻的我们'}/>
 </span></button>
}
export function HomeUniverse(p:Props){
 const scene=useRef<HTMLDivElement>(null)
 const [mode,setMode]=useState<DisplayMode>('heart')
 const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [hovering,setHovering]=useState(false)
 const [keyboardFocus,setKeyboardFocus]=useState(false)
 const [scale,setScale]=useState(1)
 const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:680px)').matches)
 const cardCount=mode==='collage'?COLLAGE_COUNT:mode==='journey'?(compact?32:64):compact?24:UNIVERSE_COUNT
 useEffect(()=>{const query=window.matchMedia('(max-width:680px)');const change=()=>setCompact(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change)},[])
 const [selected,setSelected]=useState(0)
 const [wallIds,setWallIds]=useState<string[]>([])
 const pathPhase=useRef({heart:0,ring:0})
 const holdingPhoto=useRef(false)
 const lastFormation=useRef<DisplayMode>('heart')
 const [flowingMode,setFlowingMode]=useState<DisplayMode | null>('heart')
 const photoKey=p.photos.map(photo=>photo.id).join(',')
 const orderedIds=useMemo(()=>shuffled(p.photos).map(photo=>photo.id),[photoKey])
 const ordered=orderedIds.map(id=>p.photos.find(photo=>photo.id===id)).filter((photo):photo is Photo=>Boolean(photo))
 const focus=p.photos[selected%Math.max(1,p.photos.length)]
 const currentMode=modes.findIndex(item=>item.id===mode)
 const featuredMode=mode==='heart' || mode==='ring'
 const pathFlowing=featuredMode && flowingMode===mode
 useEffect(()=>{
  if(lastFormation.current===mode)return
  lastFormation.current=mode
  setFlowingMode(null)
  if(mode!=='heart' && mode!=='ring')return
  // First let cards reach the new formation, then flow along its fixed path.
  const timer=setTimeout(()=>setFlowingMode(mode),3100)
  return()=>clearTimeout(timer)
 },[mode])
 useEffect(()=>{
  if(!pathFlowing || paused || keyboardFocus || (mode!=='heart' && mode!=='ring'))return
  const formation=mode
  const cards=Array.from(scene.current?.querySelectorAll<HTMLElement>('[data-universe-index]') || [])
  let frame=0,lastTime=0
  function animate(time:number){
   const elapsed=lastTime?Math.min(time-lastTime,64):0
   lastTime=time
   if(document.visibilityState==='visible' && !holdingPhoto.current){
    const duration=formation==='heart'?60000:56000
    pathPhase.current[formation]=(pathPhase.current[formation]+elapsed/duration)%1
    for(const card of cards){
     const index=Number(card.dataset.universeIndex)
     card.style.transform=universeTransform(universePosition(formation,index,cardCount,pathPhase.current[formation],compact))
    }
   }
   frame=requestAnimationFrame(animate)
  }
  frame=requestAnimationFrame(animate)
  return()=>cancelAnimationFrame(frame)
 },[mode,pathFlowing,paused,keyboardFocus,photoKey,compact,cardCount])
 useEffect(()=>{
  setWallIds(previous=>Array.from({length:ordered.length?cardCount:0},(_,i)=>{
   return p.photos.some(photo=>photo.id===previous[i])?previous[i]:ordered[i%ordered.length].id
  }))
 },[photoKey,cardCount])
 useEffect(()=>{
  if((mode!=='wall' && mode!=='collage') || paused || keyboardFocus || p.photos.length<2)return
  let alive=true
  const ready=new Set<string>()
  const preloads=p.photos.map(photo=>{
   const image=new Image()
   image.onload=()=>{if(alive)ready.add(photo.id)}
   void preloadPhoto(photo.url || '').then(url=>{if(alive)image.src=url})
   return image
  })
  const timers:Array<ReturnType<typeof setTimeout>>=[]
  function schedule(index:number,delay=3000+Math.random()*4000){
   timers[index]=setTimeout(()=>{
    if(!alive)return
    const element=scene.current?.querySelector<HTMLElement>(`[data-universe-index="${index}"]`)
    const rect=element?.getBoundingClientRect()
    if(document.visibilityState==='visible' && rect && rect.width>0 && rect.bottom>0 && rect.top<window.innerHeight){
     const available=shuffled(p.photos.filter(photo=>ready.has(photo.id)))
     if(available.length>1)setWallIds(previous=>previous.map((id,i)=>i===index?(available.find(photo=>photo.id!==id)?.id || id):id))
    }
    schedule(index)
   },delay)
  }
  shuffled(Array.from({length:cardCount},(_,i)=>i)).forEach((index,order)=>schedule(index,1200+order*60+Math.random()*300))
  return()=>{alive=false;timers.forEach(clearTimeout);preloads.forEach(image=>{image.onload=null})}
 },[mode,paused,keyboardFocus,p.photos,cardCount])
 useEffect(()=>{
  const index=p.photos.findIndex(photo=>photo.id===p.cover?.id)
  if(index>=0)setSelected(index)
 },[p.cover?.id])
 useEffect(()=>{
  if(paused || hovering || keyboardFocus)return
  const timer=setInterval(()=>{
   if(document.visibilityState!=='visible')return
   setMode(modes[(currentMode+1)%modes.length].id)
  },5000)
  return()=>clearInterval(timer)
 },[mode,paused,hovering,keyboardFocus,p.photos.length,currentMode])
 // The featured photograph rotates independently of formation changes.
 useEffect(()=>{
  if(!featuredMode || paused || keyboardFocus || p.photos.length<2)return
  const timer=setInterval(()=>{
   if(document.visibilityState==='visible')setSelected(value=>(value+1)%p.photos.length)
  },5000)
  return()=>clearInterval(timer)
 },[mode,featuredMode,paused,keyboardFocus,photoKey,selected])
 useEffect(()=>{
  const element=scene.current
  if(!element)return
  const resize=()=>setScale(Math.min(element.clientWidth/(compact?600:960),(element.clientHeight-(compact?44:0))/(compact?660:620),2.2))
  const observer=new ResizeObserver(resize);observer.observe(element);resize()
  return()=>observer.disconnect()
 },[compact])
 function move(direction:number){setMode(modes[(currentMode+direction+modes.length)%modes.length].id)}
 return <section className={'home-universe mode-'+mode+(paused?' universe-paused':'')+(pathFlowing?' is-path-flowing':'')} style={{'--world-scale':scale} as CSSProperties} aria-label="我们的立体照片">
  <div className="universe-scene" ref={scene} tabIndex={0} aria-label={`${modes[currentMode].label}，方向键切换造型，空格键${paused?'继续':'暂停'}动画`} onPointerMove={event=>{
   if(event.pointerType!=='mouse' && event.pointerType!=='pen')return
   holdingPhoto.current=Boolean((event.target as Element).closest('.universe-photo'))
   const rect=event.currentTarget.getBoundingClientRect()
   const x=Math.abs(event.clientX-(rect.left+rect.width*.5))
   const y=Math.abs(event.clientY-(rect.top+rect.height*.48))
   if(mode==='journey'){
    event.currentTarget.style.setProperty('--memory-look-x',`${(event.clientX-rect.left-rect.width/2)/Math.max(1,rect.width)*7}deg`)
    event.currentTarget.style.setProperty('--memory-look-y',`${-(event.clientY-rect.top-rect.height/2)/Math.max(1,rect.height)*5}deg`)
   }
   setHovering(x<Math.min(rect.width*.46,scale*440) && y<Math.min(rect.height*.43,scale*280))
  }} onPointerLeave={event=>{holdingPhoto.current=false;setHovering(false);event.currentTarget.style.setProperty('--memory-look-x','0deg');event.currentTarget.style.setProperty('--memory-look-y','0deg')}} onPointerCancel={()=>{holdingPhoto.current=false;setHovering(false)}} onFocusCapture={event=>setKeyboardFocus(event.target.matches(':focus-visible'))} onBlurCapture={event=>{
   if(!event.currentTarget.contains(event.relatedTarget))setKeyboardFocus(false)
  }} onKeyDown={event=>{
   if(event.target!==event.currentTarget)return
   if(event.key==='ArrowRight'){event.preventDefault();move(1)}
   if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}
   if(event.key===' '){event.preventDefault();setPaused(value=>!value)}
  }}>
   {ordered.length && (mode==='collage'||mode==='journey')?<MemoryLayouts mode={mode} compact={compact} scale={scale} paused={paused||keyboardFocus} photos={Array.from({length:cardCount},(_,i)=>(mode==='collage'?p.photos.find(photo=>photo.id===wallIds[i]):undefined)||ordered[i%ordered.length])} renderPhoto={(photo,index,style)=><WallPhotoCard key={index} photo={photo} index={index} tabIndex={index<ordered.length?0:-1} filled={mode==='collage'} featured={false} pick={shown=>{const i=p.photos.findIndex(item=>item.id===shown.id);if(i>=0)p.openPhoto(i)}} style={style}/>}/>:
    ordered.length ? <div className="universe-world" style={{'--world-scale':scale} as CSSProperties}><div className="universe-orbit">{Array.from({length:cardCount},(_,i)=>{
    const photo=(mode==='wall'?p.photos.find(photo=>photo.id===wallIds[i]):undefined) || ordered[i%ordered.length]
    const position=universePosition(mode as UniverseMode,i,cardCount,featuredMode?pathPhase.current[mode as 'heart' | 'ring']:0,compact)
    return <WallPhotoCard key={i} photo={photo} index={i} tabIndex={i<ordered.length?0:-1} featured={featuredMode} pick={shown=>{const originalIndex=p.photos.findIndex(item=>item.id===shown.id);if(originalIndex>=0){if(featuredMode)setSelected(originalIndex);else p.openPhoto(originalIndex)}}} style={{transform:universeTransform(position),transitionDelay:(i%7)*35+'ms'}}/>
   })}</div></div> : <button className="universe-empty" onClick={p.upload} disabled={p.busy}><Camera size={40}/><span>上传照片，放进我们的回忆</span></button>}
   {focus && featuredMode && <FeaturedPhoto photo={focus} open={id=>{const index=p.photos.findIndex(photo=>photo.id===id);if(index>=0)p.openPhoto(index)}}/>}
  </div>
  {ordered.length>0 && <>
   <button className="universe-manual-arrow universe-manual-prev" aria-label="上一个照片造型" onClick={()=>move(-1)}><ChevronLeft size={24}/></button>
   <button className="universe-manual-arrow universe-manual-next" aria-label="下一个照片造型" onClick={()=>move(1)}><ChevronRight size={24}/></button>
   <nav className="universe-manual-controls" aria-label="选择照片展示造型">{modes.map(item=><button key={item.id} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)}>{item.label}</button>)}<button className="universe-manual-pause" aria-label={paused?'继续自动轮换':'暂停自动轮换'} aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={13}/>:<Pause size={13}/>}</button><span className="universe-hover-status" role="status">{paused?'已暂停':hovering || keyboardFocus?'欣赏中 · 暂停切换':'自动轮换'}</span></nav>
  </>}
 </section>
}
