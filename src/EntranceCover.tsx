import {useEffect,useRef,useState,type ReactNode} from 'react'
import './entrance-cover.css'
const asset=(name:string)=>`${import.meta.env.BASE_URL}entrance/${name}`
const captions=['a little sunshine','just the way you are','you + me, always','my favorite person','somewhere with you']
export function EntranceCover({enter}:{enter:()=>void}){
 const [awake,setAwake]=useState(false),[leaving,setLeaving]=useState(false)
 const pending=useRef<ReturnType<typeof setTimeout>[]>([]),locked=useRef(false)
 useEffect(()=>()=>pending.current.forEach(clearTimeout),[])
 function open(){if(locked.current)return;locked.current=true;setAwake(true);pending.current=[setTimeout(()=>setLeaving(true),240),setTimeout(enter,700)]}
 return <main className={'entrance-cover'+(leaving?' cover-opening':'')} aria-label="我们的照片剪贴簿封面">
  <div className="cover-album">
   <div className="cover-paper cover-paper-one" aria-hidden="true"><b>The little things</b><span>LOVE IS IN THE EVERYDAY</span><p>Some days become stories. Some moments stay with us forever. A little sunshine, a little laughter, and you. All the ordinary things I love.</p></div>
   <div className="cover-paper cover-paper-two" aria-hidden="true"><b>Our story</b><p>the stars<br/>the moon<br/>and everything<br/>I see in you.</p><span>TO BE CONTINUED ♡</span></div>
   <div className="cover-grid-paper" aria-hidden="true"/>
   <div className="cover-blue-note" aria-hidden="true">幸好是你。<small>and it has always been you</small></div>
   {captions.map((caption,index)=><figure className={'cover-shot cover-shot-'+(index+1)} key={caption}><img src={asset(`memory-${index+1}.jpg`)} alt={['阳光里的你','可爱的表情','我们的合影','靠在一起的我们','和你看过的风景'][index]} draggable={false} fetchPriority={index===3?'high':'auto'} decoding="async"/><figcaption>{caption}</figcaption></figure>)}
   <span className="cover-stamp" aria-hidden="true">CUTIE PIE</span><h1 className="cover-romantic">Romantic <i>♡</i></h1>
   <div className="cover-sweet" aria-hidden="true"><span>S</span><span>w</span><span>e</span><span>e</span><span>t</span><i>♡</i></div>
   <div className="cover-love-letter" aria-hidden="true"><b>♡</b><p>I love the way,<br/>I love your smile.<br/>I love the way,<br/>you make life shine.</p></div>
   <div className="cover-torn-note" aria-hidden="true">把普通的日子，<br/>拼成喜欢的样子。<span>ONLY YOU & ME</span></div>
   <svg className="cover-doodles" viewBox="0 0 1440 960" fill="none" aria-hidden="true"><path d="M65 190C-10 85 125 76 90 165C150 80 220 160 65 250Z M1120 715C1045 625 1160 622 1140 690C1205 600 1280 697 1120 768Z" stroke="#cb7f91" strokeWidth="7" strokeLinecap="round"/><path d="m675 54 13 39 43-1-34 25 13 40-34-24-34 24 13-40-34-25h42z M1354 470l16 41 40 3-32 23 9 40-34-24-35 24 10-40-32-23 41-3z" stroke="#7f9da9" strokeWidth="5"/><path d="m910 855 14-35 13 35 38 4-29 22 7 36-29-20-31 20 9-36-30-22z" stroke="#ae9d76" strokeWidth="5"/></svg>
   <span className="cover-heart cover-heart-one" aria-hidden="true">♥</span><span className="cover-heart cover-heart-two" aria-hidden="true">♡</span>
   <button className={'cover-bunny'+(awake?' bunny-awake':'')} aria-label="点击小兔子，打开我们的小家" disabled={leaving} onPointerEnter={()=>setAwake(true)} onPointerLeave={()=>{if(!locked.current)setAwake(false)}} onPointerDown={()=>setAwake(true)} onFocus={()=>setAwake(true)} onBlur={()=>{if(!locked.current)setAwake(false)}} onClick={open}>
    <span className="bunny-art"><img className="bunny-body" src={asset('bunny-cutout.png')} alt="" draggable={false}/><img className="bunny-ear bunny-ear-left" src={asset('bunny-cutout.png')} alt="" draggable={false}/><img className="bunny-ear bunny-ear-right" src={asset('bunny-cutout.png')} alt="" draggable={false}/></span><span className="bunny-caption">a little secret ♡</span>
   </button>
   <span className="cover-bottom-word" aria-hidden="true">You are my favorite little moment.</span>
  </div>
 </main>
}
export function EntranceGate({children}:{children:ReactNode}){
 const [entered,setEntered]=useState(false)
 useEffect(()=>{const reset=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload()};window.addEventListener('pageshow',reset);return()=>window.removeEventListener('pageshow',reset)},[])
 return entered?<>{children}</>:<EntranceCover enter={()=>setEntered(true)}/>
}
