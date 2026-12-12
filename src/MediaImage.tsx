import {useEffect,useRef,useState} from 'react'
import {CachedImage} from './CachedImage'
import {media,peekPreviewSource,type Photo} from './lib'
export function MediaImage({photo,alt=photo.caption||'',className,eager=false}:{photo:Pick<Photo,'id'>&Partial<Pick<Photo,'caption'|'url'>>;alt?:string;className?:string;eager?:boolean}){
 const fallback=useRef(false)
 const root=useRef<HTMLSpanElement>(null),[url,setUrl]=useState(peekPreviewSource(photo.id)||photo.url||''),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{
  let alive=true,visible=false
  fallback.current=false;setUrl(peekPreviewSource(photo.id)||photo.url||'');setError(false)
  const read=()=>{void media({action:'read',ids:[photo.id]}).then(result=>{if(alive){setUrl(result.urls[photo.id]||'');setError(!result.urls[photo.id])}}).catch(()=>{if(alive)setError(true)})}
  const watch=(show:boolean)=>{if(visible===show)return;visible=show;if(show)read()}
  const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(rows=>watch(rows.some(row=>row.isIntersecting)),{rootMargin:'600px 0px'})
  if(eager)watch(true);else if(root.current&&observer)observer.observe(root.current);else watch(true)
  return()=>{alive=false;observer?.disconnect()}
 },[photo.id,photo.url,retry,eager])
 return <span className={'media-image '+(className||'')} ref={root}>{url?<CachedImage src={url} alt={alt} loading={eager?'eager':'lazy'} onError={()=>{setError(true);if(fallback.current)return;fallback.current=true;void media({action:'read',fullPreview:true,ids:[photo.id]}).then(r=>{if(r.urls[photo.id])setUrl(r.urls[photo.id])}).catch(()=>{})}}/>:<span className="media-image-placeholder">{error?'预览暂不可用':'♡'}</span>}{error&&<span role="button" tabIndex={0} className="media-image-retry" onClick={e=>{e.stopPropagation();setRetry(x=>x+1)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();setRetry(x=>x+1)}}}>重新读取</span>}</span>
}
