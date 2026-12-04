import {useEffect,useRef,useState,type ImgHTMLAttributes} from 'react'
import {previewCache} from './lib'

export function CachedImage({src,loading,...props}:ImgHTMLAttributes<HTMLImageElement>){
 const image=useRef<HTMLImageElement>(null)
 const [loaded,setLoaded]=useState<{source:string;url:string}>()
 const [version,setVersion]=useState(0)
 useEffect(()=>previewCache.subscribe(()=>{setLoaded(undefined);setVersion(value=>value+1)}),[])
 useEffect(()=>{
  if(!src)return
  const release=previewCache.retain(src)
  let alive=true,observer:IntersectionObserver|undefined
  const load=()=>{observer?.disconnect();void previewCache.get(src).then(url=>{if(alive)setLoaded({source:src,url})})}
  if(loading==='lazy' && image.current && typeof IntersectionObserver!=='undefined'){
   observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))load()},{rootMargin:'200px'});observer.observe(image.current)
  }else load()
  return()=>{alive=false;observer?.disconnect();release()}
 },[src,loading,version])
 const resolved=loaded && loaded.source===src?loaded.url:src?previewCache.peek(src):undefined
 return <img {...props} ref={image} src={resolved || undefined} loading={loading} onError={event=>{if(resolved?.startsWith('blob:') && src)setLoaded({source:src,url:src});props.onError?.(event)}}/>
}

export function preloadPhoto(source:string){
 const release=previewCache.retain(source)
 return previewCache.get(source).then(url=>new Promise<string>(resolve=>{const image=new Image();image.onload=()=>resolve(url);image.onerror=()=>resolve(url);image.src=url})).finally(release)
}

export async function decodePhoto(source:string){
 const release=previewCache.retain(source)
 try{const url=await previewCache.get(source);const image=new Image();image.src=url;await image.decode();return url}finally{release()}
}
