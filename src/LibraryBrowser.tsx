import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {DateAlbum} from './DateAlbum'
import {MemoryJournal} from './MemoryJournal'
import {MemoryViewer} from './MemoryViewer'
import {LoadMore} from './MediaWindow'
import {media,explain,type Photo,type Entry} from './lib'
import {openSignedDownload} from './signed-download'
import type {useMediaLibrary} from './useMediaLibrary'
type Props={mode:'photos'|'diary';library:ReturnType<typeof useMediaLibrary>;userId:string;entries:Entry[];busy:boolean;author:(id:string)=>string;editPhoto:(p:Photo)=>void;archive:(id:string)=>Promise<void>;write:(kind:'diary'|'letter')=>void;editEntry:(e:Entry)=>void;archiveEntry:(e:Entry)=>void;scroll:React.MutableRefObject<{photos:number;diary:number}>}
export function LibraryBrowser(p:Props){
 const {library:l}=p,[selected,setSelected]=useState<string|null>(null),[playing,setPlaying]=useState(false),[error,setError]=useState(''),[version,setVersion]=useState(0)
 const index=l.items.findIndex(photo=>photo.id===selected),photo=l.items[index]
 const [url,setUrl]=useState('')
 useEffect(()=>{let alive=true;setUrl('');if(photo)void media({action:'read',fullPreview:true,ids:l.items.slice(Math.max(0,index-1),index+2).map(p=>p.id)}).then(r=>{if(alive)setUrl(r.urls[photo.id]||'')}).catch(e=>{if(alive)setError(explain(e))});return()=>{alive=false}},[selected,photo?.id,version])
 useEffect(()=>{if(!photo)return;const t=setInterval(()=>setVersion(x=>x+1),210000);return()=>clearInterval(t)},[photo?.id])
 useEffect(()=>{if(!playing||!photo||l.items.length<2)return;const t=setTimeout(()=>setSelected(l.items[(index+1)%l.items.length].id),4500);return()=>clearTimeout(t)},[playing,index,l.items])
 useEffect(()=>{if(selected&&!photo){setSelected(null);setPlaying(false)}},[selected,photo])
 const saved=p.scroll,mode=p.mode
 useLayoutEffect(()=>{window.scrollTo(0,saved.current[mode]);const record=()=>{saved.current[mode]=window.scrollY};window.addEventListener('scroll',record,{passive:true});return()=>window.removeEventListener('scroll',record)},[mode])
 const open=(photo:Photo)=>{setError('');setSelected(photo.id)}
 return <>{l.changed&&<div className="media-update-notice">相册有更新，当前位置已保留。<button onClick={()=>{p.scroll.current[p.mode]=0;window.scrollTo(0,0);void l.refresh()}}>刷新回忆</button></div>}{p.mode==='photos'?<><div className="media-library-summary"><span>已加载 {l.items.length} 条回忆</span><button className="button secondary" disabled={!l.items.length} onClick={()=>{open(l.items[0]);setPlaying(true)}}>播放已加载的回忆</button></div><DateAlbum photos={l.items} ownerId={p.userId} busy={p.busy} author={p.author} open={i=>open(l.items[i])} edit={p.editPhoto} archive={id=>{void p.archive(id).then(()=>l.updateLoaded([id]))}}/></>:<MemoryJournal entries={p.entries} photos={l.items} userId={p.userId} busy={p.busy} author={p.author} write={p.write} edit={p.editEntry} archive={p.archiveEntry} openPhoto={open} editPhoto={p.editPhoto} requestMore={l.more} hasMore={l.hasMore} loadingMore={l.loading}/>}
 <LoadMore auto={p.mode==='photos'} more={l.more} loading={l.loading} error={l.error} hasMore={l.hasMore}/>
 {photo&&<MemoryViewer photo={{...photo,url}} index={index} count={l.items.length} playing={playing} mine author={p.author(photo.owner_id)} close={()=>{setSelected(null);setPlaying(false)}} move={n=>open(l.items[(index+n+l.items.length)%l.items.length])} toggle={()=>setPlaying(x=>!x)} edit={()=>{setSelected(null);setPlaying(false);p.editPhoto(photo)}} download={()=>void openSignedDownload(async()=>{const r=await media({action:'read',ids:[photo.id],original:true});return r.urls[photo.id]}).catch(e=>setError(explain(e)))}/>} {error&&<div role="alert" className="toast">{error}<button onClick={()=>setError('')}>关闭</button></div>}</>
}
