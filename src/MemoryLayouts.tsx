import {useEffect,useRef,type CSSProperties,type ReactNode} from 'react'
import type {Photo} from './lib'
import {collageSlot,journeyPosition} from './memory-layout'
import {universeTransform} from './photo-universe'
import './memory-layouts.css'

type Props={mode:'collage'|'journey';photos:Photo[];compact:boolean;scale:number;paused:boolean;renderPhoto:(photo:Photo,index:number,style:CSSProperties)=>ReactNode}
export function MemoryLayouts({mode,photos,compact,scale,paused,renderPhoto}:Props){
 const root=useRef<HTMLDivElement>(null)
 const phase=useRef(0)
 useEffect(()=>{
  if(mode!=='journey'||paused)return
  const cards=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-universe-index]')||[])
  let frame=0,last=0
  function animate(time:number){
   const delta=last?Math.min(64,time-last):0;last=time
   if(!document.hidden){
    phase.current=(phase.current+delta/42000)%1
    for(const card of cards){
     // Hold the card under the pointer still, so it remains easy to open.
     if(card.matches(':hover,:focus-visible'))continue
     const p=journeyPosition(Number(card.dataset.universeIndex),phase.current,compact)
     card.style.transform=universeTransform(p);card.style.opacity=String(p.opacity)
     card.style.zIndex=String(Math.round(p.z+1100))
    }
   }
   frame=requestAnimationFrame(animate)
  }
  frame=requestAnimationFrame(animate)
  return()=>cancelAnimationFrame(frame)
 },[mode,paused,compact,photos.length])
 return <div ref={root} className={'memory-layout memory-'+mode+(paused?' memory-motion-paused':'')} style={{'--world-scale':scale} as CSSProperties}>
  <div className="memory-layout-plane">{photos.map((photo,index)=>{
   const p=mode==='collage'?collageSlot(index,compact):journeyPosition(index,phase.current,compact)
   const style:CSSProperties={width:p.width,height:p.height,left:-p.width/2,top:-p.height/2,transform:mode==='collage'?`translate3d(${p.x}px,${p.y}px,0) rotate(${p.tilt}deg)`:universeTransform(p as ReturnType<typeof journeyPosition>),opacity:'opacity' in p?p.opacity:1,'--memory-index':index} as CSSProperties
   return renderPhoto(photo,index,style)
  })}</div>
 </div>
}
