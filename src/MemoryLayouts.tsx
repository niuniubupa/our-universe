import {useEffect,useRef,type CSSProperties,type ReactNode} from 'react'
import type {Photo} from './lib'
import {collageSlot,journeyPosition,JOURNEY_DURATION} from './memory-layout'
import {universeTransform} from './photo-universe'
import './memory-layouts.css'

type Props={mode:'collage'|'journey';photos:Photo[];compact:boolean;scale:number;paused:boolean;renderPhoto:(photo:Photo,index:number,style:CSSProperties)=>ReactNode}
export function MemoryLayouts({mode,photos,compact,scale,paused,renderPhoto}:Props){
 const root=useRef<HTMLDivElement>(null)
 const phase=useRef(0)
 const offsets=useRef(new Map<number,number>())
 useEffect(()=>{
  if(mode!=='journey'||paused)return
  const cards=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-universe-index]')||[])
  let frame=0,last=0
  function animate(time:number){
   const delta=last?Math.min(64,time-last):0;last=time
   if(!document.hidden){
    const step=delta/JOURNEY_DURATION
    phase.current=(phase.current+step)%1
    for(const card of cards){
     // Keep a pressed card still through the click, without jamming the stream on hover.
     const index=Number(card.dataset.universeIndex)
     if(card.matches(':active,:focus-visible')){offsets.current.set(index,(offsets.current.get(index)||0)-step);continue}
     const p=journeyPosition(index,phase.current+(offsets.current.get(index)||0),compact)
     card.style.transform=universeTransform(p);card.style.opacity=String(p.opacity)
     card.style.zIndex=String(Math.round(p.z+2200))
     card.style.pointerEvents=p.opacity>.08?'auto':'none'
    }
   }
   frame=requestAnimationFrame(animate)
  }
  frame=requestAnimationFrame(animate)
  return()=>cancelAnimationFrame(frame)
 },[mode,paused,compact,photos.length])
 return <div ref={root} className={'memory-layout memory-'+mode+(paused?' memory-motion-paused':'')} style={{'--world-scale':scale} as CSSProperties}>
  <div className="memory-layout-plane">{photos.map((photo,index)=>{
   const p=mode==='collage'?collageSlot(index,compact):journeyPosition(index,phase.current+(offsets.current.get(index)||0),compact)
   const style:CSSProperties={width:p.width,height:p.height,left:-p.width/2,top:-p.height/2,transform:mode==='collage'?`translate3d(${p.x}px,${p.y}px,0) rotate(${p.tilt}deg)`:universeTransform(p as ReturnType<typeof journeyPosition>),opacity:'opacity' in p?p.opacity:1,pointerEvents:'opacity' in p&&Number(p.opacity)<=.08?'none':'auto','--memory-index':index} as CSSProperties
   return renderPhoto(photo,index,style)
  })}</div>
 </div>
}
