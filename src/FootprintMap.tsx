import {pageCursor,decodePage} from './media-paging'
import {openSignedDownload} from './signed-download'
import { CachedImage } from './CachedImage'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Heart, LoaderCircle, MapPin, X } from 'lucide-react'
import { explain, media, supabase, type Photo } from './lib'
import { PROVINCES, provinceName } from './provinces'
import { groupProvincePhotos } from './footprint-data'
import { MemoryViewer } from './MemoryViewer'
import './footprint-map.css'
import mapRegionsData from './map-regions.json'

type Region={id:string;name:string;path:string;point?:[number,number]}
// Bundle the public geometry with the app: no first-visit request or blank
// waiting state, including when the installed app is opened offline.
const mapRegions=mapRegionsData as Region[]
type Props={ownerId:string;refreshKey:Photo[];author:(id:string)=>string;edit:(photo:Photo)=>void;openAlbum:()=>void}
export function FootprintMap(p:Props){
 const regions=mapRegions
 const [counts,setCounts]=useState(new Map<string,number>())
 const [metadata,setMetadata]=useState<Photo[]>([])
 const [active,setActive]=useState('')
 const [popupOpen,setPopupOpen]=useState(false)
 const [loading,setLoading]=useState(true)
 const [signing,setSigning]=useState(false)
 const [error,setError]=useState('')
 const [urls,setUrls]=useState<Record<string,string>>({})
 const [limit,setLimit]=useState(24)
 const [viewer,setViewer]=useState<number|null>(null)
 const [playing,setPlaying]=useState(false)
 const [urlEpoch,setUrlEpoch]=useState(0)
 const [retry,setRetry]=useState(0)
 const cache=useRef(new Map<string,{url:string;expires:number}>())
 const closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const popupPinned=useRef(false)
 const touchStart=useRef<{x:number;y:number;code:string}|null>(null)
 const ignoreHoverUntil=useRef(0)
 function holdPopup(){if(closeTimer.current)clearTimeout(closeTimer.current)}
 function dismissPopup(){holdPopup();popupPinned.current=false;setPopupOpen(false)}
 function leaveProvince(){holdPopup();if(!popupPinned.current)closeTimer.current=setTimeout(()=>{if(!popupPinned.current)setPopupOpen(false)},180)}
 useEffect(()=>()=>holdPopup(),[])
 useEffect(()=>{
  const outside=(event:PointerEvent)=>{if(!(event.target instanceof Element) || !event.target.closest('.footprint-province,.footprint-popover,.footprint-region-list'))dismissPopup()}
  document.addEventListener('pointerdown',outside)
  return()=>document.removeEventListener('pointerdown',outside)
 },[])
 useEffect(()=>{const timer=setInterval(()=>setUrlEpoch(value=>value+1),150000);return()=>clearInterval(timer)},[])
 useEffect(()=>{cache.current.clear()},[p.ownerId])
 useEffect(()=>{
  let alive=true
  setLoading(true);setError('')
  async function load(){
   const {data,error}=await supabase.rpc('province_media_counts')
   if(error)throw error
   if(alive)setCounts(new Map((data||[]).map((row:{province_code:string|null;total:number})=>[row.province_code||'',Number(row.total)])))
  }
  load().catch(reason=>{if(alive)setError(/province_code/.test(explain(reason))?'省份功能尚未升级，请运行 009_photo_province.sql 后重试。':explain(reason))}).finally(()=>{if(alive)setLoading(false)})
  return()=>{alive=false}
 },[p.ownerId,p.refreshKey,retry])
 const groups=useMemo(()=>new Map([...counts].filter(([code])=>code)),[counts])
 const selected=metadata
 const visible=selected.slice(0,limit).map(photo=>({...photo,url:urls[photo.id]}))
 const chosen=viewer===null?undefined:visible[viewer]
 const labelled=[...groups.values()].reduce((sum,n)=>sum+n,0),totalMedia=[...counts.values()].reduce((sum,n)=>sum+n,0)
 useEffect(()=>{setLimit(24);setViewer(null);setPlaying(false)},[active])
 useEffect(()=>{
  if(!playing || viewer===null || visible.length<2)return
  const timer=setInterval(()=>setViewer(index=>index===null?null:(index+1)%visible.length),4500)
  return()=>clearInterval(timer)
 },[playing,viewer,visible.length])
 const provincePage=useRef({code:'',items:[] as Photo[],cursor:pageCursor([]),hasMore:true})
 useEffect(()=>{
  let alive=true;const controller=new AbortController()
  if(provincePage.current.code!==active){provincePage.current={code:active,items:[],cursor:pageCursor([]),hasMore:true};setMetadata([])}
  const state=provincePage.current
  if(!active||!popupOpen||!state.hasMore||state.items.length>=limit)return
  setSigning(true)
  const timer=setTimeout(()=>{void (async()=>{
   const {data,error}=await supabase.rpc('province_media_page',{p_province:active,...state.cursor}).abortSignal(controller.signal)
   if(error)throw error;if(!alive)return
   const page=decodePage<Photo>(data||[]);state.items=[...state.items,...page.items];state.cursor=pageCursor(page.items);state.hasMore=page.hasMore;setMetadata(state.items)
  })().catch(e=>{if(alive)setError(explain(e))}).finally(()=>{if(alive)setSigning(false)})},180)
  return()=>{alive=false;clearTimeout(timer);controller.abort()}
 },[active,limit,popupOpen,retry])
 useEffect(()=>{
  let alive=true
  setSigning(true)
  async function sign(){
   const items=[...new Map([...selected.slice(0,4),...(viewer===null?[]:selected.slice(Math.max(0,viewer-1),viewer+2))].map(photo=>[photo.id,photo])).values()]
   const missing=items.filter(photo=>!cache.current.has(photo.id) || cache.current.get(photo.id)!.expires<Date.now())
   for(let start=0;start<missing.length;start+=100){
    const result=await media({action:'read',ids:missing.slice(start,start+100).map(photo=>photo.id)})
    if(!alive)return
    for(const [id,url] of Object.entries(result.urls || {}))cache.current.set(id,{url:String(url),expires:Date.now()+120000});while(cache.current.size>128)cache.current.delete(cache.current.keys().next().value!)
   }
   if(alive)setUrls(Object.fromEntries(items.map(photo=>[photo.id,cache.current.get(photo.id)?.url || ''])))
  }
  // Hovering across the map never sends one request for every crossed province.
  const timer=setTimeout(()=>{sign().catch(reason=>{if(alive)setError(explain(reason))}).finally(()=>{if(alive)setSigning(false)})},180)
  return()=>{alive=false;clearTimeout(timer)}
 },[active,selected,limit,retry,urlEpoch,viewer])
 function choose(code:string,pinned=false){holdPopup();popupPinned.current=pinned;setError('');setActive(code);setPopupOpen(true)}
 const anchor=regions.find(region=>region.id===active)?.point || [450,350]
 const below=anchor[1]<220
 return <div className="footprint-page">
  <header className="footprint-heading"><span className="eyebrow">EVERYWHERE, WITH YOU</span><h1>把喜欢，走成足迹 <Heart size={24}/></h1><p>山川湖海，都想和你一起去看看。</p><div className="footprint-summary"><span><MapPin size={15}/>点亮了 <strong>{groups.size}</strong> 个省级地区</span><span>{labelled} 张有位置的回忆</span>{totalMedia>labelled && <button onClick={p.openAlbum}>{totalMedia-labelled} 张照片还没填省份，去补充 ↗</button>}</div><p className="footprint-hint">移到一个省份，翻开几张属于那里的回忆 · 手机点击查看</p></header>
  {error && <div className="footprint-error" role="alert">{error}<button onClick={()=>setRetry(value=>value+1)}>重试</button></div>}
  <section className="footprint-map-panel" aria-label="中国省级足迹地图" onMouseLeave={leaveProvince}>
   <div className="footprint-canvas">
    <svg className="footprint-svg" viewBox="0 0 900 770" aria-label="选择省份查看照片">
     <defs><linearGradient id="footprint-visited" x2=".8" y2="1"><stop stopColor="#d5a5b6"/><stop offset="1" stopColor="#b985a0"/></linearGradient></defs>
     {regions.map(region=>region.name?<g key={region.id} className="footprint-region">
      <path d={region.path} className={'footprint-province '+(groups.has(region.id)?'visited ':'')+(popupOpen && active===region.id?'selected':'')} fillRule="evenodd" role="button" tabIndex={0} aria-label={`${region.name}，${groups.get(region.id) || 0} 张照片`} aria-pressed={popupOpen && active===region.id} onPointerDown={event=>{if(event.pointerType!=='mouse'){ignoreHoverUntil.current=Date.now()+1500;touchStart.current={x:event.clientX,y:event.clientY,code:region.id};holdPopup()}}} onPointerUp={event=>{const start=touchStart.current;touchStart.current=null;if(event.pointerType!=='mouse'&&start&&start.code===region.id&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<12){event.preventDefault();choose(region.id,true)}}} onPointerCancel={()=>{touchStart.current=null}} onPointerEnter={event=>{if(event.pointerType==='mouse'&&Date.now()>ignoreHoverUntil.current&&!popupPinned.current&&window.matchMedia('(hover:hover) and (pointer:fine)').matches)choose(region.id)}} onPointerLeave={event=>{if(event.pointerType==='mouse')leaveProvince()}} onFocus={event=>{if(Date.now()>ignoreHoverUntil.current&&event.currentTarget.matches(':focus-visible'))choose(region.id,true)}} onBlur={leaveProvince} onClick={()=>choose(region.id,true)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(region.id,true)}else if(event.key==='Escape')dismissPopup()}}/>
      {region.point && <text x={region.point[0]} y={region.point[1]} className={'footprint-region-label '+(groups.has(region.id)?'lit':'')} aria-hidden="true">{region.name.replace(/维吾尔自治区|壮族自治区|回族自治区|特别行政区|自治区|省|市/g,'')}</text>}
      {region.point && groups.has(region.id) && <g className="footprint-beacon" aria-hidden="true" pointerEvents="none" style={{animationDelay:`${Number(region.id)%7 * -.6}s`}}><circle className="beacon-wave" cx={region.point[0]} cy={region.point[1]-13} r="7"/><circle className="beacon-dot" cx={region.point[0]} cy={region.point[1]-13} r="2.4"/></g>}
     </g>:<path key={region.id} d={region.path} className="footprint-boundary"/>)}
    </svg>
    {popupOpen && <aside key={active} className={'footprint-popover '+(below?'below':'above')} role="dialog" aria-label={provinceName(active)+'的回忆'} style={{left:`clamp(136px, ${anchor[0]/9}%, calc(100% - 136px))`,top:`${anchor[1]/7.7}%`}} onMouseEnter={holdPopup} onMouseLeave={leaveProvince} onFocusCapture={holdPopup} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))leaveProvince()}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();dismissPopup()}}}>
     <button className="footprint-popup-close" aria-label="关闭省份预览" onClick={dismissPopup}><X size={14}/></button>
     <span className="eyebrow">LITTLE MEMORIES</span><h2><MapPin size={15}/>{provinceName(active)}<small>{counts.get(active)||0} 条</small></h2>
     {loading?<p className="footprint-popup-note"><LoaderCircle size={16}/>正在翻开回忆…</p>:selected.length?<>
      <div className="footprint-photo-stack">{visible.slice(0,4).map((photo,index)=><button key={photo.id} className={'stack-photo stack-'+index} disabled={!photo.url} onClick={()=>{holdPopup();setViewer(index)}} aria-label={'打开照片：'+(photo.caption||'我们的回忆')}>{photo.url?<CachedImage src={photo.url} alt={photo.caption||'我们的回忆'}/>:<span><Camera size={22}/></span>}<time>{photo.taken_on || '某一天'}</time></button>)}</div>
      <p className="footprint-popup-note">{signing?'正在读取私有照片…':'几张回忆，叠成想念。点击照片放大'}</p>
      {(counts.get(active)||0)>selected.length && <button className="footprint-popup-more" onClick={()=>setLimit(value=>value+24)} disabled={signing}>再翻开一些回忆</button>}
     </>:<div className="footprint-popup-empty"><Heart size={24}/><p>这里，等我们一起留下回忆。</p><button onClick={p.openAlbum}>去相册添加位置 ↗</button></div>}
    </aside>}
   </div>
   <div className="footprint-legend"><span><i/>还在期待</span><span><i/>我们去过</span><small>按照片填写的省份自动点亮</small></div>
   <p className="footprint-credit">地图数据：<a href="https://datav.aliyun.com/portal/school/atlas/area_selector" target="_blank" rel="noreferrer">阿里云 DataV.GeoAtlas</a> · 仅记录省级位置，不获取 GPS</p>
  </section>
  <div className="footprint-region-list" aria-label="省份列表">{PROVINCES.map(province=><button key={province.code} className={(groups.has(province.code)?'visited ':'')+(popupOpen && active===province.code?'selected':'')} aria-pressed={popupOpen && active===province.code} onClick={()=>choose(province.code,true)}>{province.name}{groups.has(province.code) && <span>{groups.get(province.code)}</span>}</button>)}</div>
  {chosen && <MemoryViewer photo={chosen} index={viewer!} count={visible.length} playing={playing} mine={true} author={p.author(chosen.owner_id)} close={()=>{setViewer(null);setPlaying(false)}} move={n=>setViewer(index=>(index!+n+visible.length)%visible.length)} toggle={()=>setPlaying(value=>!value)} edit={()=>{setViewer(null);p.edit(chosen)}} download={()=>{void openSignedDownload(async()=>{const result=await media({action:'read',ids:[chosen.id],original:true});return result.urls[chosen.id]}).catch(reason=>setError(explain(reason)))}}/>}
 </div>
}
