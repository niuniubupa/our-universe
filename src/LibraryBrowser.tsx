import {AlbumFind} from './AlbumFind'
import {MemoryCalendar} from './MemoryDates'
import type {UnreadAnchor} from './UnreadLocator'
import {PinnedAlbum} from './PinnedAlbum'
import {supabase,type Member} from './lib'
import {schedulePreviewWarmup} from './preview-warmup'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {DateAlbum} from './DateAlbum'
import {MemoryJournal} from './MemoryJournal'
import {MemoryViewer} from './MemoryViewer'
import {LoadMore} from './MediaWindow'
import {media,explain,type Photo,type Entry} from './lib'
import {openSignedDownload} from './signed-download'
import type {useMediaLibrary} from './useMediaLibrary'
type Props={unreadVisit?:UnreadAnchor;unreadTarget?:string;members:Member[];mode:'photos'|'diary';library:ReturnType<typeof useMediaLibrary>;userId:string;entries:Entry[];busy:boolean;author:(id:string)=>string;editPhoto:(p:Photo)=>void;archive:(id:string)=>Promise<void>;write:(kind:'diary'|'letter'|'time')=>void;editEntry:(e:Entry)=>void;archiveEntry:(e:Entry)=>void;scroll:React.MutableRefObject<{photos:number;diary:number}>}
export function LibraryBrowser(p:Props){
 const {library:l}=p,[selected,setSelected]=useState<string|null>(null),[playing,setPlaying]=useState(false),[error,setError]=useState('')
 const [albumView,setAlbumView]=useState<'pinned'|'all'|'new'|'calendar'|'search'>('pinned'),[pinVersion,setPinVersion]=useState(0),[pinOverrides,setPinOverrides]=useState<Record<string,boolean>>({}),[pinBusy,setPinBusy]=useState(false),[pinnedSelection,setPinnedSelection]=useState<Photo|null>(null)
 const index=l.items.findIndex(photo=>photo.id===selected),photo=pinnedSelection||l.items[index]
 const isPinned=(photo:Photo)=>pinOverrides[photo.id]??Boolean(photo.pinned_at)
 async function togglePin(photo:Photo){if(pinBusy)return;setPinBusy(true);setError('');const next=!isPinned(photo);try{const r=await supabase.rpc('set_photo_pinned',{photo_id:photo.id,pinned:next});if(r.error)throw r.error;setPinOverrides(old=>({...old,[photo.id]:next}));setPinVersion(v=>v+1);void l.updateLoaded([photo.id])}catch(e){setError(/set_photo_pinned|pinned_at/.test(explain(e))?'置顶功能需要先完成后台升级（019_album_pins.sql）。':explain(e))}finally{setPinBusy(false)}}
 useEffect(()=>{if(photo)return schedulePreviewWarmup([l.items[index+1],l.items[index-1]].filter(p=>p&&!p.content_type?.startsWith('video/')).map(p=>p.id),true)},[photo?.id,l.items])
 useEffect(()=>{if(pinnedSelection||!playing||!photo||l.items.length<2)return;const t=setTimeout(()=>setSelected(l.items[(index+1)%l.items.length].id),4500);return()=>clearTimeout(t)},[playing,index,l.items])
 useEffect(()=>{if(selected&&!photo){setSelected(null);setPlaying(false)}},[selected,photo])
 const updates=p.unreadVisit?.photoUpdates
 useEffect(()=>{if(p.mode==='photos'&&p.unreadTarget){
  if(updates?.length)setAlbumView('new')
  else {setAlbumView('all');void l.ensure(p.unreadTarget)}
 }},[p.mode,p.unreadTarget,updates])
 const showSingle=(photo:Photo)=>{setSelected(null);setPlaying(false);setPinnedSelection(photo)}
 const saved=p.scroll,mode=p.mode
 useLayoutEffect(()=>{window.scrollTo(0,saved.current[mode]);const record=()=>{saved.current[mode]=window.scrollY};window.addEventListener('scroll',record,{passive:true});return()=>window.removeEventListener('scroll',record)},[mode])
 const open=(photo:Photo)=>{setPinnedSelection(null);setError('');setSelected(photo.id)}
 return <>{l.changed&&<div className="media-update-notice">相册有更新，当前位置已保留。<button onClick={()=>{p.scroll.current[p.mode]=0;window.scrollTo(0,0);void l.refresh()}}>刷新回忆</button></div>}{p.mode==='photos'?<><nav className="album-view-tabs" aria-label="相册展示方式"><button aria-pressed={albumView==='pinned'} onClick={()=>setAlbumView('pinned')}>置顶回忆</button><button aria-pressed={albumView==='all'} onClick={()=>setAlbumView('all')}>全部照片</button>
   <button aria-pressed={albumView==='calendar'} onClick={()=>setAlbumView('calendar')}>日历</button>
   <button aria-pressed={albumView==='search'} onClick={()=>setAlbumView('search')}>搜索</button>
   {!!updates?.length&&<button aria-pressed={albumView==='new'} onClick={()=>setAlbumView('new')}>本次新增</button>}
  </nav>
  {albumView==='calendar'?<MemoryCalendar open={showSingle}/>:
   albumView==='search'||albumView==='new'?<AlbumFind key={albumView} updates={albumView==='new'?updates:undefined} open={showSingle}/>:
   albumView==='pinned'?<PinnedAlbum member={id=>p.members.find(m=>m.id===id)} ownerId={p.userId} refresh={pinVersion} open={showSingle} all={()=>setAlbumView('all')} remove={photo=>void togglePin(photo)}/>:<><div className="media-library-summary"><span>已加载 {l.items.length} 条回忆</span><button className="button secondary" disabled={!l.items.length} onClick={()=>{open(l.items[0]);setPlaying(true)}}>播放已加载的回忆</button></div><DateAlbum focusId={p.unreadTarget} photos={l.items} ownerId={p.userId} busy={p.busy||pinBusy} pin={photo=>void togglePin(photo)} isPinned={isPinned} author={p.author} open={i=>open(l.items[i])} edit={p.editPhoto} archive={id=>{void p.archive(id).then(()=>l.updateLoaded([id]))}}/></>}</>:<MemoryJournal updates={p.unreadVisit?.journalUpdates} loadError={l.error} mailTarget={p.unreadVisit?.mailTarget} unreadTarget={p.unreadTarget} entries={p.entries} photos={l.items} userId={p.userId} busy={p.busy} author={p.author} write={p.write} edit={p.editEntry} archive={p.archiveEntry} openPhoto={open} editPhoto={p.editPhoto} requestMore={l.more} hasMore={l.hasMore} loadingMore={l.loading}/>}
 {(p.mode==='photos'&&albumView==='all')&&<LoadMore auto={p.mode==='photos'} more={l.more} loading={l.loading} error={l.error} hasMore={l.hasMore}/>}
 {photo&&<MemoryViewer photo={photo} index={pinnedSelection?0:index} count={pinnedSelection?1:l.items.length} playing={playing} mine author={p.author(photo.owner_id)} close={()=>{setPinnedSelection(null);setSelected(null);setPlaying(false)}} move={n=>!pinnedSelection&&open(l.items[(index+n+l.items.length)%l.items.length])} toggle={()=>{if(!pinnedSelection)setPlaying(x=>!x)}} edit={()=>{setPinnedSelection(null);setSelected(null);setPlaying(false);p.editPhoto(photo)}} download={()=>void openSignedDownload(async()=>{const r=await media({action:'read',ids:[photo.id],original:true});return r.urls[photo.id]}).catch(e=>setError(explain(e)))}/>} {error&&<div role="alert" className="toast">{error}<button onClick={()=>setError('')}>关闭</button></div>}</>
}
