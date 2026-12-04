import {canWarmPreviews} from './preview-preload'
import { useEffect, useRef, useState } from 'react'
import { Heart, Pause, Play } from 'lucide-react'
import {loginPreviewCache} from './lib'
import {getLoginGallery,peekLoginGallery,peekLoginPicture,prepareLoginPicture,type PreparedLoginPicture} from './login-gallery-cache'
import { shuffled } from './random-photos'
import {fillLoginTiles,replaceLoginTile,type LoginPicture} from './login-photo-selection'

type Picture=LoginPicture
function columns(){return window.innerWidth<=600?3:window.innerWidth<=1000?4:6}
function CollagePhoto({ picture }: { picture?: Picture }) {
 const slot=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false)
 useEffect(()=>{const el=slot.current;if(!el)return;const observer=new IntersectionObserver(rows=>setVisible(rows.some(row=>row.isIntersecting)),{rootMargin:'200px'});observer.observe(el);return()=>observer.disconnect()},[])
 const initial=picture?peekLoginPicture(picture):undefined
 const [current,setCurrent]=useState<PreparedLoginPicture|undefined>(initial)
 const [incoming,setIncoming]=useState<PreparedLoginPicture>()
 const [ratio,setRatio]=useState<number|undefined>(initial?.ratio)
 const [blending,setBlending]=useState(false)
 const currentRef=useRef<PreparedLoginPicture|undefined>(initial)
 useEffect(()=>{const release=current?loginPreviewCache.retain(current.source):undefined,releaseIncoming=incoming?loginPreviewCache.retain(incoming.source):undefined;return()=>{release?.();releaseIncoming?.()}},[current?.source,incoming?.source])
 useEffect(()=>{
  if(!picture){currentRef.current=undefined;setCurrent(undefined);setIncoming(undefined);setRatio(undefined);return}
  if(!visible)return
  let alive=true
  let firstFrame=0,secondFrame=0
  let finish:ReturnType<typeof setTimeout> | undefined
  setIncoming(undefined);setBlending(false)
  void prepareLoginPicture(picture,true).then(next=>{
   if(!alive)return
   if(!currentRef.current){currentRef.current=next;setCurrent(next);setRatio(next.ratio)}
   else if(currentRef.current.id===next.id){currentRef.current=next;setCurrent(next)}
   else{
    setIncoming(next)
    firstFrame=requestAnimationFrame(()=>{secondFrame=requestAnimationFrame(()=>setBlending(true))})
    finish=setTimeout(()=>{currentRef.current=next;setCurrent(next);setIncoming(undefined);setBlending(false)},2100)
   }
  }).catch(()=>{})
  return()=>{alive=false;clearTimeout(finish);cancelAnimationFrame(firstFrame);cancelAnimationFrame(secondFrame)}
 },[picture?.id,picture?.url,visible])
 if(!current)return <div ref={slot} className="memory-photo-placeholder"><span/><Heart size={28}/></div>
 return <div ref={slot} className="memory-photo-frame" style={{aspectRatio:ratio}}>
  <img className="memory-photo-current" src={current.url} alt="" decoding="async"/>
  {incoming && <div className={'memory-photo-incoming '+(blending?'is-blending':'')}><img src={incoming.url} alt="" decoding="async"/></div>}
 </div>
}
export function LoginCollage({ onMotionChange }: { onMotionChange?: (paused: boolean) => void }) {
 const [columnCount,setColumnCount]=useState(columns),tileCount=columnCount*8
 const [pool,setPool]=useState<Picture[]>(peekLoginGallery)
 const [tiles,setTiles]=useState<Picture[]>(()=>fillLoginTiles(peekLoginGallery(),[],tileCount))
 const tileRef=useRef<Picture[]>(tiles)
 useEffect(()=>{const resize=()=>setColumnCount(columns());window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)},[])
 const reservedUntil=useRef(new Map<string,number>())
 const seen=useRef(new Set<string>())
 const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>onMotionChange?.(paused),[paused,onMotionChange])
 useEffect(()=>{
  let alive=true
  async function refresh(){
   if(document.visibilityState!=='visible')return
   let photos:Picture[];try{photos=await getLoginGallery()}catch{return}
   if(!alive)return;setPool(photos)
   const next=fillLoginTiles(photos,tileRef.current,tileCount)
   tileRef.current=next;setTiles(next)
   next.forEach(photo=>seen.current.add(photo.id))
  }
  void refresh();const timer=setInterval(()=>void refresh(),180000);document.addEventListener('visibilitychange',refresh)
  return()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[tileCount])
 useEffect(()=>{
  if(paused || pool.length<2)return
  let alive=true
  // Preload replacements; each frame has its own independently renewed timer.
  const ready=new Map<string,number>(pool.flatMap(photo=>{const hit=peekLoginPicture(photo);return hit?[[photo.id,hit.ratio] as [string,number]]:[]}))
  let workers=0
  const failed=new Set<string>()
  function warm(){
   if(!alive||!canWarmPreviews(document.hidden,(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection)||workers>=2||pool.filter(p=>ready.has(p.id)&&!seen.current.has(p.id)).length>=10)return
   const next=pool.find(p=>!ready.has(p.id)&&!warming.has(p.id)&&!failed.has(p.id)&&!seen.current.has(p.id))||pool.find(p=>!ready.has(p.id)&&!warming.has(p.id)&&!failed.has(p.id))
   if(!next)return
   warming.add(next.id);workers++
   void prepareLoginPicture(next).then(photo=>{if(alive)ready.set(next.id,photo.ratio)}).catch(()=>failed.add(next.id)).finally(()=>{workers--;warming.delete(next.id)})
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
     if(reservedUntil.current.size<(columnCount===3?2:6)&&previous[index]&&!blocked.has(previous[index].id)){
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
  shuffled(Array.from({length:Math.min(tileCount,pool.length)},(_,i)=>i)).forEach((index,order)=>{
   schedule(index,1800+order*160+Math.random()*650)
  })
  return()=>{alive=false;timers.forEach(timer=>clearTimeout(timer));clearInterval(warmTimer)}
 },[pool,paused,tileCount,columnCount])
 return <><div className={'memory-photo-backdrop '+(paused?'backdrop-paused':'')} aria-hidden="true"><div className="memory-photo-grid">{Array.from({length:columnCount},(_,column)=><div className={'memory-photo-column memory-photo-column-'+column} key={column}>{Array.from({length:tiles.length?Math.max(0,Math.ceil((tiles.length-column)/columnCount)):8},(_,row)=>{
  const i=row*columnCount+column
  return <div className={'memory-photo-tile tile-tone-'+i%4} data-photo-index={i} key={i}><CollagePhoto picture={tiles[i]}/></div>
 })}</div>)}</div><div className="memory-photo-veil"/><div className="memory-photo-vignette"/></div><button className="memory-motion-toggle" onClick={()=>setPaused(v=>!v)} aria-label={paused?'开启照片背景动态':'暂停照片背景动态'} aria-pressed={paused}>{paused?<Play size={13}/>:<Pause size={13}/>}<span>{paused?'播放回忆':'暂停回忆'}</span></button></>
}
