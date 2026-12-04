import {useEffect,useRef,useState} from 'react'
import {Play} from 'lucide-react'
import {CachedImage} from './CachedImage'
import {media,imageCache,explain,type Photo} from './lib'
export function VideoMemory({photo}:{photo:Photo}){
 const [url,setUrl]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [poster,setPoster]=useState('')
 useEffect(()=>{setPoster('');if(!photo.url)return;let alive=true;const cache=imageCache(photo.url),release=cache.retain(photo.url);void cache.get(photo.url).then(url=>{if(alive)setPoster(url)});return()=>{alive=false;release()}},[photo.url])
 const version=useRef(0)
 useEffect(()=>{version.current++;setUrl('');setError('');setBusy(false);return()=>{version.current++}},[photo.id])
 async function play(){const token=++version.current;setBusy(true);setError('');try{const result=await media({action:'read',ids:[photo.id],original:true});if(!result.urls[photo.id])throw new Error('视频不可用，请刷新相册后重试');if(token===version.current)setUrl(result.urls[photo.id])}catch(e){if(token===version.current)setError(explain(e))}finally{if(token===version.current)setBusy(false)}}
 return <div className="video-memory">{url?<video key={url} src={url} poster={poster||undefined} controls autoPlay playsInline preload="metadata" aria-label={photo.caption||'回忆视频'} onError={()=>{setUrl('');setError('视频编码不支持、链接过期或网络异常；可重试，或下载原视频播放')}}/>:<><CachedImage src={photo.url} alt={photo.caption||'视频封面'}/><button type="button" className="video-memory-play" disabled={busy} onClick={()=>void play()}><Play size={24}/>{busy?'正在打开…':'播放视频'}</button></>}{error&&<p role="alert">{error}</p>}</div>
}
