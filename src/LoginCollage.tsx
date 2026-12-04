import { useEffect, useRef, useState } from 'react'
import { Heart, Pause, Play } from 'lucide-react'
import { supabase } from './lib'
import { shuffled } from './random-photos'
import {fillLoginTiles,replaceLoginTile,uniqueLoginPhotos,type LoginPicture} from './login-photo-selection'

type Picture=LoginPicture
const TILE_COUNT=48
const COLUMN_COUNT=6
function CollagePhoto({ picture }: { picture?: Picture }) {
 const slot=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false)
 useEffect(()=>{const el=slot.current;if(!el)return;const observer=new IntersectionObserver(rows=>setVisible(rows.some(row=>row.isIntersecting)),{rootMargin:'200px'});observer.observe(el);return()=>observer.disconnect()},[])
 const [current,setCurrent]=useState<Picture>()
 const [incoming,setIncoming]=useState<Picture>()
 const [ratio,setRatio]=useState<number>()
 const [blending,setBlending]=useState(false)
 const currentRef=useRef<Picture | undefined>(undefined)
 useEffect(()=>{
  if(!picture||!visible)return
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
 },[picture?.id,picture?.url,visible])
 if(!current)return <div ref={slot} className="memory-photo-placeholder"><span/><Heart size={28}/></div>
 return <div ref={slot} className="memory-photo-frame" style={{aspectRatio:ratio}}>
  <img className="memory-photo-current" src={current.url} alt="" decoding="async"/>
  {incoming && <div className={'memory-photo-incoming '+(blending?'is-blending':'')}><img src={incoming.url} alt="" decoding="async"/></div>}
 </div>
}
export function LoginCollage({ onMotionChange }: { onMotionChange?: (paused: boolean) => void }) {
 const [pool,setPool]=useState<Picture[]>([])
 const [tiles,setTiles]=useState<Picture[]>([])
 const tileRef=useRef<Picture[]>([])
 const reservedUntil=useRef(new Map<string,number>())
 const seen=useRef(new Set<string>())
 const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>onMotionChange?.(paused),[paused,onMotionChange])
 useEffect(()=>{
  let alive=true
  async function refresh(){
   if(document.visibilityState!=='visible')return
   const {data,error}=await supabase.functions.invoke('login-gallery',{body:{}})
   if(error || !Array.isArray(data?.photos) || !alive)return
   const photos=uniqueLoginPhotos(data.photos as Picture[]);setPool(photos)
   const next=fillLoginTiles(photos,tileRef.current,TILE_COUNT)
   tileRef.current=next;setTiles(next)
   next.forEach(photo=>seen.current.add(photo.id))
  }
  void refresh();const timer=setInterval(()=>void refresh(),180000);document.addEventListener('visibilitychange',refresh)
  return()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[])
 useEffect(()=>{
  if(paused || pool.length<2)return
  let alive=true
  // Preload replacements; each frame has its own independently renewed timer.
  const ready=new Map<string,number>()
  let workers=0
  const failed=new Set<string>()
  const cancelLoads=new Set<()=>void>()
  function warm(){
   if(!alive||document.hidden||workers>=2||pool.filter(p=>ready.has(p.id)&&!seen.current.has(p.id)).length>=10)return
   const next=pool.find(p=>!ready.has(p.id)&&!warming.has(p.id)&&!failed.has(p.id)&&!seen.current.has(p.id))||pool.find(p=>!ready.has(p.id)&&!warming.has(p.id)&&!failed.has(p.id))
   if(!next)return
   warming.add(next.id);workers++
   void new Promise<void>(resolve=>{const image=new Image();let timer:ReturnType<typeof setTimeout>;const done=()=>{clearTimeout(timer);image.onload=null;image.onerror=null;cancelLoads.delete(done);resolve()};cancelLoads.add(done);image.onload=()=>{if(alive)ready.set(next.id,image.naturalWidth/image.naturalHeight);done()};image.onerror=()=>{failed.add(next.id);done()};timer=setTimeout(()=>{failed.add(next.id);done()},15000);image.src=next.url}).finally(()=>{workers--;warming.delete(next.id)})
  }
  const warming=new Set<string>()
  const warmTimer=setInterval(()=>{warm();warm()},1000);warm();warm()
  const timers:Array<ReturnType<typeof setTimeout>>=[]
  function schedule(index:number,delay=3000+Math.random()*4000){
   timers[index]=setTimeout(()=>{
    if(!alive)return
    const tile=document.querySelector<HTMLElement>(`.memory-photo-tile[data-photo-index="${index}"]`)
    const rect=tile?.getBoundingClientRect()
    const visible=document.visibilityState==='visible' && rect && rect.width>0 && rect.height>0 && rect.bottom>0 && rect.top<window.innerHeight
    const available=pool.filter(photo=>ready.has(photo.id))
    if(visible && available.length>1){
     const visibleIndices=new Set<number>()
     document.querySelectorAll<HTMLElement>('.memory-photo-tile[data-photo-index]').forEach(node=>{const r=node.getBoundingClientRect();if(r.width>0&&r.height>0&&r.bottom>0&&r.top<window.innerHeight)visibleIndices.add(Number(node.dataset.photoIndex))})
     const now=Date.now()
     for(const [id,until]of reservedUntil.current)if(until<=now)reservedUntil.current.delete(id)
     const blocked=new Set(reservedUntil.current.keys())
     const previous=tileRef.current
     if(previous[index]&&!blocked.has(previous[index].id)){
      const result=replaceLoginTile(previous,index,available,visibleIndices,blocked,seen.current,ready,rect.width/rect.height)
      if(result){
       result.changedIds.forEach(id=>{reservedUntil.current.set(id,now+2600);seen.current.add(id)})
       tileRef.current=result.tiles;setTiles(result.tiles)
      }
     }
    }
    // Hidden frames also renew their delay, avoiding a burst on tab return.
    schedule(index)
   },delay)
  }
  shuffled(Array.from({length:Math.min(TILE_COUNT,pool.length)},(_,i)=>i)).forEach((index,order)=>{
   schedule(index,1800+order*160+Math.random()*650)
  })
  return()=>{alive=false;timers.forEach(timer=>clearTimeout(timer));clearInterval(warmTimer);cancelLoads.forEach(done=>done())}
 },[pool,paused])
 return <><div className={'memory-photo-backdrop '+(paused?'backdrop-paused':'')} aria-hidden="true"><div className="memory-photo-grid">{Array.from({length:COLUMN_COUNT},(_,column)=><div className={'memory-photo-column memory-photo-column-'+column} key={column}>{Array.from({length:tiles.length?Math.max(0,Math.ceil((tiles.length-column)/COLUMN_COUNT)):TILE_COUNT/COLUMN_COUNT},(_,row)=>{
  const i=row*COLUMN_COUNT+column
  return <div className={'memory-photo-tile tile-tone-'+i%4} data-photo-index={i} key={i}><CollagePhoto picture={tiles[i]}/></div>
 })}</div>)}</div><div className="memory-photo-veil"/><div className="memory-photo-vignette"/></div><button className="memory-motion-toggle" onClick={()=>setPaused(v=>!v)} aria-label={paused?'开启照片背景动态':'暂停照片背景动态'} aria-pressed={paused}>{paused?<Play size={13}/>:<Pause size={13}/>}<span>{paused?'播放回忆':'暂停回忆'}</span></button></>
}
