import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import type {Photo} from './lib'
import {decodePhoto} from './CachedImage'
import {morphReference,referencePosition,referenceCardTransform,REFERENCE_TRANSITION,wallColumns,wallPage,type ReferenceMode,type ReferenceTile} from './reference-layout'
import {visibleAnimation} from './visible-animation'
import './reference-display.css'

type Props={mode:ReferenceMode;photos:Photo[];pool:Photo[];compact:boolean;scale:number;paused:boolean;renderPhoto:(photo:Photo,index:number,style:CSSProperties)=>ReactNode}
export function ReferenceDisplay({mode,photos,pool,compact,scale,paused,renderPhoto}:Props){
 const root=useRef<HTMLDivElement>(null)
 const time=useRef(0)
 const enteredAt=useRef(0)
 const lastMode=useRef(mode)
 const positions=useRef<ReferenceTile[]>([])
 const transition=useRef<{from:ReferenceTile[];elapsed:number}|null>(null)
 const ready=useRef<Photo[]>([])
 const assignments=useRef(new Map<number,{key:string;photo:Photo}>())
 const visit=useRef(0)
 const [pages,setPages]=useState<number[]>(()=>Array.from({length:wallColumns(compact)},()=>0))
 const [focused,setFocused]=useState(photos[0]?.id||'')
 const pageRef=useRef(pages)
 const poolKey=pool.map(photo=>photo.id+photo.url).join('|')
 const dimensions=photos.map((_,index)=>{const p=referencePosition(mode,index,0,compact);return {width:p.width,height:p.height}})
 useEffect(()=>{setFocused(value=>pool.some(photo=>photo.id===value)?value:pool[0]?.id||'')},[poolKey])
 useEffect(()=>{
  if(mode!=='cluster'||paused||pool.length<2)return
  const timer=setInterval(()=>{if(!document.hidden)setFocused(value=>pool[(pool.findIndex(photo=>photo.id===value)+1)%pool.length].id)},5000)
  return()=>clearInterval(timer)
 },[mode,paused,poolKey,focused])
 if(positions.current.length!==photos.length)positions.current=photos.map((_,i)=>positions.current[i]||referencePosition(mode,i,time.current-enteredAt.current,compact))
 useLayoutEffect(()=>{
  if(lastMode.current!==mode){
   transition.current=paused?null:{from:positions.current.map(p=>({...p})),elapsed:0}
   lastMode.current=mode
   visit.current++
   enteredAt.current=time.current
   pageRef.current=Array.from({length:wallColumns(compact)},()=>0);setPages(pageRef.current)
   root.current?.setAttribute('data-morphing',paused?'false':'true')
  }
 },[mode,paused])
 useEffect(()=>{
  let alive=true;ready.current=[]
  if(mode!=='wall')return
  // Visible cards load normally. Warm replacement images two at a time rather
  // than decoding eighty full previews together on a phone.
  let index=0
  const candidates=pool.slice(0,compact?48:80)
  async function warm(){while(alive&&index<candidates.length){const photo=candidates[index++];try{const url=await decodePhoto(photo.url||'');if(alive&&url)ready.current.push(photo)}catch{/* Failed previews are never used as replacements. */}}}
  void Promise.all([warm(),warm()])
  return()=>{alive=false}
 },[poolKey,mode,compact])
 useEffect(()=>{
  const cards=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-universe-index]')||[])
  const geometry=cards.map((card,index)=>({card,base:referencePosition(mode,index,0,compact),depth:NaN,opacity:NaN,interactive:undefined as boolean|undefined}))
  function paint(delta:number){
   if(!paused&&!document.hidden){
    time.current+=delta
    if(transition.current)transition.current.elapsed+=delta
   }
   const morph=transition.current,progress=morph?Math.min(1,morph.elapsed/REFERENCE_TRANSITION):1
   for(const item of geometry){
    const {card,base}=item
    const index=Number(card.dataset.universeIndex),target=referencePosition(mode,index,time.current-enteredAt.current,compact)
    const p=morph?morphReference(morph.from[index]||target,target,progress,index):target
    positions.current[index]=p
    card.style.transform=referenceCardTransform(p,base)
    if(p.opacity!==item.opacity){card.style.opacity=String(p.opacity);item.opacity=p.opacity}
    const depth=Math.round(p.depth+1500)
    if(depth!==item.depth){card.style.zIndex=String(depth);item.depth=depth}
    const interactive=p.opacity>.1&&index<pool.length
    if(interactive!==item.interactive){card.style.pointerEvents=p.opacity>.1?'auto':'none';card.tabIndex=interactive?0:-1;item.interactive=interactive}
   }
   if(morph&&progress>=1){transition.current=null;root.current?.setAttribute('data-morphing','false')}
   if(mode==='wall'&&!paused&&ready.current.length>1){
    const next=Array.from({length:wallColumns(compact)},(_,column)=>wallPage(time.current-enteredAt.current,column))
    if(next.some((value,i)=>value!==pageRef.current[i])){pageRef.current=next;setPages(next)}
   }
  }
  const element=root.current
  if(element)return visibleAnimation(element,compact?1000/30:1000/60,paint,paused)
 },[mode,paused,compact,photos.length,pool.length])
 return <div ref={root} className={'reference-display reference-'+mode+(paused?' reference-paused':'')} style={{'--world-scale':scale} as CSSProperties} onClickCapture={event=>{
  if(mode!=='cluster')return
  const card=(event.target as Element).closest<HTMLElement>('[data-universe-index]')
  if(card&&Number(card.dataset.universeIndex)>0&&card.dataset.photoId){event.stopPropagation();setFocused(card.dataset.photoId)}
 }}>
  <div className="reference-photo-plane">{photos.map((photo,index)=>{
   const p=positions.current[index],page=pages[index%wallColumns(compact)]||0
   const assignment=assignments.current.get(index),key=visit.current+':'+page
   if(mode==='wall'&&page&&ready.current.length>1&&assignment?.key!==key){
    assignments.current.set(index,{key,photo:ready.current[(index+page*wallColumns(compact)*5)%ready.current.length]})
   }
   const saved=assignments.current.get(index)?.photo
   const shown=mode==='cluster'&&index===0?(pool.find(item=>item.id===focused)||photo):saved?pool.find(item=>item.id===saved.id)||photo:photo
   const base=dimensions[index]
   return renderPhoto(shown,index,{width:base.width,height:base.height,left:-base.width/2,top:-base.height/2,transform:referenceCardTransform(p,base),opacity:p.opacity,zIndex:Math.round(p.depth+1500),pointerEvents:p.opacity>.1?'auto':'none'})
  })}</div>
  <div className="reference-sparks" aria-hidden="true">{Array.from({length:compact?12:70},(_,index)=><i key={index} style={{'--spark-angle':`${index*137.508}deg`,'--spark-distance':`${70+(index%9)*27}px`,'--spark-delay':`${-(index%13)*.17}s`} as CSSProperties}/>)}</div>
 </div>
}
