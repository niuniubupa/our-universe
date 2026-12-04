import {warmLoginGallery} from './login-gallery-cache'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import './entrance-cover.css'
const asset=(name:string)=>`${import.meta.env.BASE_URL}entrance/${name}`
export function EntranceCover({enter}:{enter:()=>void}){
 const [awake,setAwake]=useState(false),[leaving,setLeaving]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false)
 const image=useRef<HTMLImageElement>(null)
 useEffect(()=>warmLoginGallery(),[])
 const pending=useRef<ReturnType<typeof setTimeout>[]>([]),locked=useRef(false)
 useEffect(()=>{if(image.current?.complete&&image.current.naturalWidth)setReady(true);return()=>pending.current.forEach(clearTimeout)},[])
 function open(){if(locked.current)return;locked.current=true;setAwake(true);pending.current=[setTimeout(()=>setLeaving(true),240),setTimeout(enter,700)]}
 return <main className={'entrance-cover'+(leaving?' cover-opening':'')} aria-label="我们的照片剪贴簿封面">
  <div className="cover-album">
   <picture className="cover-flat-picture">
    <source media="(max-width:700px)" srcSet={asset('cover-mobile-v1.webp')}/>
    <img ref={image} className={'cover-flat-image'+(ready?' is-ready':'')} src={asset('cover-desktop-v1.webp')} alt="用我们的五张照片拼成的浪漫剪贴簿" loading="eager" fetchPriority="high" decoding="sync" draggable={false} onLoad={()=>{setReady(true);setFailed(false)}} onError={()=>setFailed(true)}/>
   </picture>
   {failed&&<button className="cover-retry" onClick={()=>window.location.reload()}>封面暂未加载，点击重试</button>}
   <button className={'cover-bunny'+(awake?' bunny-awake':'')} aria-label="点击小兔子，打开我们的小家" disabled={leaving} onPointerEnter={()=>setAwake(true)} onPointerLeave={()=>{if(!locked.current)setAwake(false)}} onPointerDown={()=>setAwake(true)} onFocus={()=>setAwake(true)} onBlur={()=>{if(!locked.current)setAwake(false)}} onClick={open}>
    <span className="bunny-art"><img className="bunny-body" src={asset('bunny-cutout.png')} alt="" draggable={false}/><img className="bunny-ear bunny-ear-left" src={asset('bunny-cutout.png')} alt="" draggable={false}/><img className="bunny-ear bunny-ear-right" src={asset('bunny-cutout.png')} alt="" draggable={false}/></span><span className="bunny-caption">a little secret ♡</span>
   </button>
  </div>
 </main>
}
export function EntranceGate({children}:{children:ReactNode}){
 const [entered,setEntered]=useState(false)
 useEffect(()=>{const reset=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload()};window.addEventListener('pageshow',reset);return()=>window.removeEventListener('pageshow',reset)},[])
 return entered?<>{children}</>:<EntranceCover enter={()=>setEntered(true)}/>
}
