import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
const measured=new Map<string,number>()
if(typeof window!=='undefined')window.addEventListener('media-library-reset',()=>measured.clear())
export function WindowBlock({children,estimate=1200,eager=false,cacheKey=''}:{children:ReactNode;estimate?:number;eager?:boolean;cacheKey?:string}){
 const key=cacheKey+':'+(typeof window==='undefined'?0:window.innerWidth)
 const root=useRef<HTMLDivElement>(null),height=useRef(measured.get(key)||estimate),[visible,setVisible]=useState(eager)
 useEffect(()=>{const element=root.current;if(!element||typeof IntersectionObserver==='undefined'){setVisible(true);return}const observer=new IntersectionObserver(rows=>setVisible(rows.some(row=>row.isIntersecting)),{rootMargin:'1600px 0px'});observer.observe(element);return()=>observer.disconnect()},[])
 useLayoutEffect(()=>{if(!visible||!root.current)return;const element=root.current;const measure=()=>{if(element.offsetHeight){height.current=element.offsetHeight;measured.set(key,height.current);if(measured.size>1000)measured.delete(measured.keys().next().value!)}};measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect()},[visible])
 return <div ref={root} style={visible?undefined:{height:height.current,overflow:'hidden'}}>{visible?children:null}</div>
}
export function LoadMore({more,loading,error,hasMore,auto=true}:{more:()=>Promise<void>;loading:boolean;error:string;hasMore:boolean;auto?:boolean}){
 const root=useRef<HTMLDivElement>(null),callback=useRef(more);callback.current=more
 useEffect(()=>{if(!auto||!hasMore||loading||error||!root.current||typeof IntersectionObserver==='undefined')return;const observer=new IntersectionObserver(rows=>{if(rows.some(row=>row.isIntersecting))void callback.current()},{rootMargin:'1200px 0px'});observer.observe(root.current);return()=>observer.disconnect()},[auto,loading,error,hasMore])
 return <div ref={root} className="media-load-more" aria-live="polite">{error&&<p role="alert">{error}</p>}{hasMore?<button className="button secondary" disabled={loading} onClick={()=>void more()}>{loading?'正在准备更多回忆…':error?'重试加载':'加载更多回忆'}</button>:<p>这次的回忆，已经翻到底了 ♡</p>}</div>
}
