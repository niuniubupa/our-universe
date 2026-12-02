import { useEffect, useRef, useState } from 'react'
import { Heart, Pause, Play } from 'lucide-react'
import { supabase } from './lib'
import { shuffled } from './random-photos'

type Picture={id:string;url:string}
const TILE_COUNT=48
const COLUMN_COUNT=6
function fillGrid(pool:Picture[]) { const result:Picture[]=[]; while(pool.length && result.length<TILE_COUNT) result.push(...shuffled(pool)); return result.slice(0,TILE_COUNT) }
function CollagePhoto({ picture }: { picture?: Picture }) {
 const [current,setCurrent]=useState<Picture>()
 const [incoming,setIncoming]=useState<Picture>()
 const [ratio,setRatio]=useState<number>()
 const [blending,setBlending]=useState(false)
 const currentRef=useRef<Picture | undefined>(undefined)
 useEffect(()=>{
  if(!picture)return
  let alive=true
  let firstFrame=0,secondFrame=0
  let finish:ReturnType<typeof setTimeout> | undefined
  setIncoming(undefined);setBlending(false)
  const image=new Image()
  image.onload=()=>{
   if(!alive)return
   if(!currentRef.current){
    currentRef.current=picture;setCurrent(picture)
    setRatio(image.naturalWidth/image.naturalHeight)
   }else if(currentRef.current.id===picture.id){
    currentRef.current=picture;setCurrent(picture)
   }else{
    setIncoming(picture)
    firstFrame=requestAnimationFrame(()=>{secondFrame=requestAnimationFrame(()=>setBlending(true))})
    finish=setTimeout(()=>{
     currentRef.current=picture;setCurrent(picture)
     setIncoming(undefined);setBlending(false)
    },2100)
   }
  }
  // Keep the existing photo if a replacement cannot load.
  image.src=picture.url
  return()=>{alive=false;image.onload=null;clearTimeout(finish);cancelAnimationFrame(firstFrame);cancelAnimationFrame(secondFrame)}
 },[picture?.id,picture?.url])
 if(!current)return <div className="memory-photo-placeholder"><span/><Heart size={28}/></div>
 return <div className="memory-photo-frame" style={{aspectRatio:ratio}}>
  <img className="memory-photo-current" src={current.url} alt="" decoding="async"/>
  {incoming && <div className={'memory-photo-incoming '+(blending?'is-blending':'')}><img src={incoming.url} alt="" decoding="async"/></div>}
 </div>
}
export function LoginCollage({ onMotionChange }: { onMotionChange?: (paused: boolean) => void }) {
 const [pool,setPool]=useState<Picture[]>([])
 const [tiles,setTiles]=useState<Picture[]>([])
 const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>onMotionChange?.(paused),[paused,onMotionChange])
 useEffect(()=>{
  let alive=true
  async function refresh(){
   if(document.visibilityState!=='visible')return
   const {data,error}=await supabase.functions.invoke('login-gallery',{body:{}})
   if(error || !Array.isArray(data?.photos) || !alive)return
   const photos:Picture[]=data.photos;setPool(photos)
   setTiles(previous=>{const byId=new Map(photos.map(p=>[p.id,p]));const retained=previous.map(p=>byId.get(p.id)).filter((p):p is Picture=>Boolean(p));return retained.length===TILE_COUNT?retained:fillGrid(photos)})
  }
  void refresh();const timer=setInterval(()=>void refresh(),180000);document.addEventListener('visibilitychange',refresh)
  return()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[])
 useEffect(()=>{
  if(paused || pool.length<2)return
  let alive=true
  // Preload replacements; each frame has its own independently renewed timer.
  const ready=new Map<string,number>()
  const preloads=pool.map(photo=>{
   const image=new Image()
   image.onload=()=>{if(alive)ready.set(photo.id,image.naturalWidth/image.naturalHeight)}
   image.src=photo.url
   return image
  })
  const timers:Array<ReturnType<typeof setTimeout>>=[]
  function schedule(index:number,delay=3000+Math.random()*4000){
   timers[index]=setTimeout(()=>{
    if(!alive)return
    const tile=document.querySelector<HTMLElement>(`.memory-photo-tile[data-photo-index="${index}"]`)
    const rect=tile?.getBoundingClientRect()
    const visible=document.visibilityState==='visible' && rect && rect.width>0 && rect.height>0 && rect.bottom>0 && rect.top<window.innerHeight
    const available=pool.filter(photo=>ready.has(photo.id))
    if(visible && available.length>1){
     const random=Math.random()
     setTiles(previous=>previous.map((photo,i)=>{
      if(i!==index)return photo
      const candidates=available.filter(candidate=>candidate.id!==photo.id)
      const frameRatio=rect.width/rect.height
      const difference=(candidate:Picture)=>Math.abs(Math.log((ready.get(candidate.id) ?? frameRatio)/frameRatio))
      const similar=candidates.filter(candidate=>difference(candidate)<.3)
      const choices=similar.length?similar:candidates.sort((a,b)=>difference(a)-difference(b)).slice(0,1)
      return choices[Math.floor(random*choices.length)] ?? photo
     }))
    }
    // Hidden frames also renew their delay, avoiding a burst on tab return.
    schedule(index)
   },delay)
  }
  shuffled(Array.from({length:TILE_COUNT},(_,i)=>i)).forEach((index,order)=>{
   schedule(index,1800+order*160+Math.random()*650)
  })
  return()=>{alive=false;timers.forEach(timer=>clearTimeout(timer));preloads.forEach(image=>{image.onload=null})}
 },[pool,paused])
 return <><div className={'memory-photo-backdrop '+(paused?'backdrop-paused':'')} aria-hidden="true"><div className="memory-photo-grid">{Array.from({length:COLUMN_COUNT},(_,column)=><div className={'memory-photo-column memory-photo-column-'+column} key={column}>{Array.from({length:TILE_COUNT/COLUMN_COUNT},(_,row)=>{
  const i=row*COLUMN_COUNT+column
  return <div className={'memory-photo-tile tile-tone-'+i%4} data-photo-index={i} key={i}><CollagePhoto picture={tiles[i]}/></div>
 })}</div>)}</div><div className="memory-photo-veil"/><div className="memory-photo-vignette"/></div><button className="memory-motion-toggle" onClick={()=>setPaused(v=>!v)} aria-label={paused?'开启照片背景动态':'暂停照片背景动态'} aria-pressed={paused}>{paused?<Play size={13}/>:<Pause size={13}/>}<span>{paused?'播放回忆':'暂停回忆'}</span></button></>
}
