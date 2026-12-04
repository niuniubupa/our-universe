import {cachedFirst} from './preview-sources'
import { CachedImage, preloadPhoto, decodePhoto } from './CachedImage'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Camera, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Photo } from './lib'
import { shuffled } from './random-photos'
import './home-universe.css'
import { MemoryLayouts } from './MemoryLayouts'
import { ReferenceDisplay } from './ReferenceDisplay'
import {referenceCardCount,type ReferenceMode} from './reference-layout'
import { COLLAGE_COUNT } from './memory-layout'
import { HOME_MODES, MODE_INTERVAL, type DisplayMode } from './home-display'

type Props={photos:Photo[];busy:boolean;openPhoto:(index:number)=>void;upload:()=>void}
const modes=HOME_MODES

function WallPhotoCard({photo,index,featured,style,pick,tabIndex,filled=false,instant=false}:{photo:Photo;index:number;featured:boolean;style:CSSProperties;pick:(photo:Photo)=>void;tabIndex:number;filled?:boolean;instant?:boolean}){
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
   setPrevious(!instant&&displayed.current.id!==photo.id?displayed.current:undefined)
   displayed.current=photo;setCurrent(photo)
   finish=setTimeout(()=>setPrevious(undefined),2000)
  }
  void preloadPhoto(photo.url || '').then(url=>{if(alive)preload.src=url})
  return()=>{alive=false;preload.onload=null;clearTimeout(finish)}
 },[photo.id,photo.url,instant])
 return <button className="universe-photo" data-universe-index={index} data-photo-id={current.id} tabIndex={tabIndex} aria-label={(featured?'设为主照片：':'查看照片：')+(current.caption || '我们的回忆')} onClick={()=>pick(current)} style={style}><span className="universe-tile-frame">
  {filled && <CachedImage className="collage-photo-ambient" src={current.url} alt="" draggable={false}/>}
  {previous && <CachedImage className="universe-tile-previous" src={previous.url} alt=""/>}
  <CachedImage key={current.id} src={current.url} alt={current.caption || '我们的回忆'} loading={index<18?'eager':'lazy'} draggable={false}/>
 </span></button>
}

export function HomeUniverse(p:Props){
 const scene=useRef<HTMLDivElement>(null)
 const [mode,setMode]=useState<DisplayMode>(modes[0].id)
 const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [hovering,setHovering]=useState(false)
 const [keyboardFocus,setKeyboardFocus]=useState(false)
 const [scale,setScale]=useState(1)
 const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:680px)').matches)
 const referenceMode=mode==='heart'||mode==='wall'||mode==='cluster'
 const cardCount=referenceMode?referenceCardCount(mode as ReferenceMode,compact):mode==='collage'?COLLAGE_COUNT:compact?32:64
 useEffect(()=>{const query=window.matchMedia('(max-width:680px)');const change=()=>setCompact(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change)},[])
 const [wallIds,setWallIds]=useState<string[]>([])
 const photoKey=p.photos.map(photo=>photo.id).join(',')
 const previousOrder=useRef<string[]>([])
 const orderedIds=useMemo(()=>{const known=new Set(p.photos.map(photo=>photo.id)),kept=previousOrder.current.filter(id=>known.has(id)),seen=new Set(kept);const additions=cachedFirst(shuffled(p.photos.filter(photo=>!seen.has(photo.id))),photo=>Boolean(photo.previewReady)).map(photo=>photo.id);previousOrder.current=[...kept,...additions];return previousOrder.current},[photoKey])
 const ordered=orderedIds.map(id=>p.photos.find(photo=>photo.id===id)).filter((photo):photo is Photo=>Boolean(photo))
 const currentMode=modes.findIndex(item=>item.id===mode)
 useEffect(()=>{
  setWallIds(previous=>Array.from({length:ordered.length?cardCount:0},(_,i)=>{
   return p.photos.some(photo=>photo.id===previous[i])?previous[i]:ordered[i%ordered.length].id
  }))
 },[photoKey,cardCount])
 useEffect(()=>{
  if(mode!=='collage' || paused || keyboardFocus || p.photos.length<2)return
  let alive=true
  const ready=new Set<string>()
  const candidates=shuffled(p.photos).slice(0,compact?12:24)
  let warmIndex=0
  async function warm(){while(alive&&!document.hidden&&warmIndex<candidates.length){const photo=candidates[warmIndex++];try{await decodePhoto(photo.url||'');if(alive)ready.add(photo.id)}catch{}}}
  void Promise.all([warm(),warm()])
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
  return()=>{alive=false;timers.forEach(clearTimeout)}
 },[mode,paused,keyboardFocus,p.photos,cardCount])
 useEffect(()=>{
  if(paused || hovering || keyboardFocus)return
  const timer=setInterval(()=>{
   if(document.visibilityState!=='visible')return
   setMode(modes[(currentMode+1)%modes.length].id)
  },MODE_INTERVAL)
  return()=>clearInterval(timer)
 },[mode,paused,hovering,keyboardFocus,p.photos.length,currentMode])
 useEffect(()=>{
  const element=scene.current
  if(!element)return
  const resize=()=>setScale(Math.min(element.clientWidth/(compact?600:960),(element.clientHeight-(compact?44:0))/(compact?660:620),2.2))
  const observer=new ResizeObserver(resize);observer.observe(element);resize()
  return()=>observer.disconnect()
 },[compact])
 function tile(photo:Photo,index:number,style:CSSProperties){return <WallPhotoCard key={index} photo={photo} index={index} tabIndex={index<ordered.length&&style.opacity!==0?0:-1} filled={!compact&&(mode==='collage'||mode==='wall')} instant={mode==='wall'} featured={mode==='cluster'&&index>0} pick={shown=>{const i=p.photos.findIndex(item=>item.id===shown.id);if(i>=0)p.openPhoto(i)}} style={style}/>}
 function move(direction:number){setMode(modes[(currentMode+direction+modes.length)%modes.length].id)}
 return <section className={'home-universe mode-'+mode+(paused?' universe-paused':'')} style={{'--world-scale':scale} as CSSProperties} aria-label="我们的立体照片">
  <div className="universe-scene" ref={scene} tabIndex={0} aria-label={`${modes[currentMode].label}，方向键切换造型，空格键${paused?'继续':'暂停'}动画`} onPointerMove={event=>{
   if(event.pointerType!=='mouse' && event.pointerType!=='pen')return
   const rect=event.currentTarget.getBoundingClientRect()
   const x=Math.abs(event.clientX-(rect.left+rect.width*.5))
   const y=Math.abs(event.clientY-(rect.top+rect.height*.48))
   if(mode==='journey'){
    event.currentTarget.style.setProperty('--memory-look-x',`${(event.clientX-rect.left-rect.width/2)/Math.max(1,rect.width)*7}deg`)
    event.currentTarget.style.setProperty('--memory-look-y',`${-(event.clientY-rect.top-rect.height/2)/Math.max(1,rect.height)*5}deg`)
   }
   setHovering(x<Math.min(rect.width*.46,scale*440) && y<Math.min(rect.height*.43,scale*280))
  }} onPointerLeave={event=>{setHovering(false);event.currentTarget.style.setProperty('--memory-look-x','0deg');event.currentTarget.style.setProperty('--memory-look-y','0deg')}} onPointerCancel={()=>{setHovering(false)}} onFocusCapture={event=>setKeyboardFocus(event.target.matches(':focus-visible'))} onBlurCapture={event=>{
   if(!event.currentTarget.contains(event.relatedTarget))setKeyboardFocus(false)
  }} onKeyDown={event=>{
   if(event.target!==event.currentTarget)return
   if(event.key==='ArrowRight'){event.preventDefault();move(1)}
   if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}
   if(event.key===' '){event.preventDefault();setPaused(value=>!value)}
  }}>
   {ordered.length && referenceMode?<ReferenceDisplay mode={mode as ReferenceMode} compact={compact} scale={scale} paused={paused||keyboardFocus} pool={ordered} photos={Array.from({length:cardCount},(_,i)=>ordered[i%ordered.length])} renderPhoto={tile}/>:
    ordered.length && (mode==='collage'||mode==='journey')?<MemoryLayouts mode={mode} compact={compact} scale={scale} paused={paused||keyboardFocus} photos={Array.from({length:cardCount},(_,i)=>(mode==='collage'?p.photos.find(photo=>photo.id===wallIds[i]):undefined)||ordered[i%ordered.length])} renderPhoto={tile}/>:
    <button className="universe-empty" onClick={p.upload} disabled={p.busy}><Camera size={40}/><span>上传照片，放进我们的回忆</span></button>}
  </div>
  {ordered.length>0 && <>
   <button className="universe-manual-arrow universe-manual-prev" aria-label="上一个照片造型" onClick={()=>move(-1)}><ChevronLeft size={24}/></button>
   <button className="universe-manual-arrow universe-manual-next" aria-label="下一个照片造型" onClick={()=>move(1)}><ChevronRight size={24}/></button>
   <nav className="universe-manual-controls" aria-label="选择照片展示造型">{modes.map(item=><button key={item.id} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)}>{item.label}</button>)}<button className="universe-manual-pause" aria-label={paused?'继续自动轮换':'暂停自动轮换'} aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={13}/>:<Pause size={13}/>}</button><span className="universe-hover-status" role="status">{paused?'已暂停':hovering || keyboardFocus?'欣赏中 · 暂停切换':'自动轮换'}</span></nav>
  </>}
 </section>
}
