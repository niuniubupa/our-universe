import {useEffect,useMemo,useState,type CSSProperties} from 'react'
import type {Photo} from './lib'
import {CachedImage} from './CachedImage'
import {shuffled} from './random-photos'
import './home-backdrop.css'

// Remember IDs only between pages; private URLs continue to come from the session.
let rememberedPool:string[]=[]

function MemoryPrint({photos,index,moving}:{photos:Photo[];index:number;moving:boolean}){
 const [current,setCurrent]=useState(photos[0])
 const [incoming,setIncoming]=useState<Photo>()
 const [ready,setReady]=useState(false)
 const [attempt,setAttempt]=useState(0)
 useEffect(()=>{
  if(!moving || photos.length<2 || incoming)return
  const timer=setTimeout(()=>{
   const choices=photos.filter(photo=>photo.id!==current.id)
   setIncoming(choices[Math.floor(Math.random()*choices.length)])
  },12000+Math.random()*6000)
  return()=>clearTimeout(timer)
 },[moving,current,photos,incoming,attempt])
 useEffect(()=>{
  if(!incoming)return
  // A failed or stalled image leaves the existing print visible.
  const timer=setTimeout(()=>{setIncoming(undefined);setReady(false);setAttempt(value=>value+1)},20000)
  return()=>clearTimeout(timer)
 },[incoming])
 useEffect(()=>{
  if(!incoming || !ready)return
  const timer=setTimeout(()=>{setCurrent(incoming);setIncoming(undefined);setReady(false)},2600)
  return()=>clearTimeout(timer)
 },[incoming,ready])
 return <div className={'home-memory-print print-'+index} style={{'--print-delay':`${-index*5}s`} as CSSProperties}>
  <CachedImage className={'memory-print-ambient'+(ready?' is-leaving':'')} src={current.url} alt="" draggable={false}/>
  <CachedImage className={'memory-print-current'+(ready?' is-leaving':'')} src={current.url} alt="" draggable={false}/>
  {incoming && <><CachedImage className={'memory-print-ambient memory-print-incoming'+(ready?' is-ready':'')} src={incoming.url} alt="" draggable={false}/><CachedImage key={incoming.id} className={'memory-print-incoming'+(ready?' is-ready':'')} src={incoming.url} alt="" draggable={false} onLoad={()=>setReady(true)} onError={()=>{setIncoming(undefined);setReady(false);setAttempt(value=>value+1)}}/></>}
 </div>
}

export function HomeBackdrop({photos}:{photos:Photo[]}){
 const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:680px)').matches)
 const [moving,setMoving]=useState(()=>!document.hidden&&!window.matchMedia('(prefers-reduced-motion:reduce)').matches)
 const key=photos.filter(photo=>photo.url).map(photo=>photo.id).join(',')
 const poolIds=useMemo(()=>{
  const available=key.split(',').filter(Boolean)
  const kept=rememberedPool.filter(id=>available.includes(id))
  rememberedPool=[...kept,...shuffled(available.filter(id=>!kept.includes(id)))].slice(0,12)
  return rememberedPool
 },[key])
 const pool=useMemo(()=>poolIds.map(id=>photos.find(photo=>photo.id===id)!).filter(Boolean),[poolIds,photos])
 const count=Math.min(compact?2:5,pool.length)
 const groups=useMemo(()=>Array.from({length:count},(_,index)=>pool.filter((_,i)=>i%count===index)),[pool,count])
 useEffect(()=>{
  const small=window.matchMedia('(max-width:680px)'),reduce=window.matchMedia('(prefers-reduced-motion:reduce)')
  const sync=()=>{setCompact(small.matches);setMoving(!document.hidden&&!reduce.matches)}
  small.addEventListener('change',sync);reduce.addEventListener('change',sync);document.addEventListener('visibilitychange',sync)
  return()=>{small.removeEventListener('change',sync);reduce.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)}
 },[])
 return <div className={'home-memory-backdrop'+(!moving?' backdrop-still':'')} aria-hidden="true">
  <div className={'home-memory-prints print-count-'+count} key={poolIds.join(',')+count}>
   {groups.map((group,index)=><MemoryPrint key={index} index={index} moving={moving} photos={group}/>)}
  </div>
  <div className="home-memory-veil"/>
 </div>
}
