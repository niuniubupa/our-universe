import {useEffect,useRef,useState} from 'react'
import {CachedImage} from './CachedImage'
import {media,type Photo} from './lib'
export function MediaImage({photo,alt=photo.caption,className}:{photo:Photo;alt?:string;className?:string}){
 const fallback=useRef(false)
 const root=useRef<HTMLSpanElement>(null),[url,setUrl]=useState(photo.url||''),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{
  let alive=true,visible=false,timer:ReturnType<typeof setInterval>|undefined
  fallback.current=false;setUrl(photo.url||'');setError(false)
  const read=()=>{void media({action:'read',ids:[photo.id]}).then(result=>{if(alive){setUrl(result.urls[photo.id]||'');setError(!result.urls[photo.id])}}).catch(()=>{if(alive)setError(true)})}
  const watch=(show:boolean)=>{if(visible===show)return;visible=show;clearInterval(timer);if(show){read();timer=setInterval(()=>{if(!document.hidden)read()},210000)}}
  const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(rows=>watch(rows.some(row=>row.isIntersecting)),{rootMargin:'600px 0px'})
  if(root.current&&observer)observer.observe(root.current);else watch(true)
  return()=>{alive=false;observer?.disconnect();clearInterval(timer)}
 },[photo.id,photo.url,retry])
 return <span className={'media-image '+(className||'')} ref={root}>{url?<CachedImage src={url} alt={alt} loading="lazy" onError={()=>{setError(true);if(fallback.current)return;fallback.current=true;void media({action:'read',fullPreview:true,ids:[photo.id]}).then(r=>{if(r.urls[photo.id])setUrl(r.urls[photo.id])}).catch(()=>{})}}/>:<span className="media-image-placeholder">{error?'预览暂不可用':'♡'}</span>}{error&&<span role="button" tabIndex={0} className="media-image-retry" onClick={e=>{e.stopPropagation();setRetry(x=>x+1)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();setRetry(x=>x+1)}}}>重新读取</span>}</span>
}
