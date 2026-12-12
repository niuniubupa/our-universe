import {PhotoReplies} from './PhotoReplies'
import {createPortal} from 'react-dom'
import {VideoMemory} from './VideoMemory'
import {isVideoType} from '../supabase/functions/_shared/media-files'
import {VoicePlayer} from './VoiceNotes'
import { CachedImage,decodePhoto } from './CachedImage'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Heart, Pause, Play, X } from 'lucide-react'
import {media,peekPreviewSource,type Photo} from './lib'
import { provinceName } from './provinces'

export function MemoryViewer({ photo, index, count, playing, mine, author, close, move, toggle, edit, download }: { photo: Photo; index: number; count: number; playing: boolean; mine: boolean; author: string; close: () => void; move: (n: number) => void; toggle: () => void; edit: () => void; download: () => void }) {
  const [full,setFull]=useState<{id:string;url:string}>()
  const clearUrl=full?.id===photo.id?full.url:undefined
  useEffect(()=>{let alive=true
    if(!isVideoType(photo.content_type))void media({action:'read',fullPreview:true,ids:[photo.id]}).then(async r=>{
      const url=r.urls[photo.id]
      if(!alive||!url)return
      // Keep the already-visible thumbnail while the larger image is downloading.
      await decodePhoto(url)
      if(alive)setFull({id:photo.id,url})
    }).catch(()=>{})
    return()=>{alive=false}
  },[photo.id,photo.content_type])
  const video=isVideoType(photo.content_type)
  useEffect(()=>{if(video&&playing)toggle()},[video,playing,toggle])
  const guard=useRef<()=>boolean>(()=>true)
  const navigate=(act:()=>void)=>{if(guard.current())act()}
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const focused = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden';document.body.dataset.memoryViewer='open';if(panel.current)panel.current.scrollTop=0;panel.current?.focus({preventScroll:true})
    return () => { document.body.style.overflow = overflow;delete document.body.dataset.memoryViewer;focused?.focus({preventScroll:true}) }
  }, [])
  useEffect(()=>{const area=panel.current?.querySelector('.viewer-spread');if(area)area.scrollTop=0},[photo.id])
  return createPortal(<div className={'memory-viewer '+(playing?'is-playing':'')} ref={panel} role="dialog" aria-modal="true" aria-label="照片与那天的故事" tabIndex={-1} onKeyDown={e => {
    if (e.key!=='Escape' && e.key!=='Tab' && (e.target as HTMLElement).closest('audio,video,input,textarea'))return
    if (e.key === 'ArrowLeft') { e.preventDefault(); navigate(()=>move(-1)) }
    if (e.key === 'ArrowRight') { e.preventDefault(); navigate(()=>move(1)) }
    if (e.key === 'Escape') {e.stopPropagation();navigate(close)}
    if (e.key === 'Tab') {
      const buttons = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),textarea:not(:disabled),video[controls],audio[controls]') || [])
      if (e.shiftKey && (document.activeElement === buttons[0] || document.activeElement === panel.current)) { e.preventDefault(); buttons.at(-1)?.focus() }
      if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0]?.focus() }
    }
  }}>
    <div className="viewer-toolbar"><span><Heart size={14}/> OUR LITTLE MEMORIES <small>{index+1} / {count}</small></span><div><button className="viewer-download" aria-label={video?'下载原视频':'下载原图'} onClick={download}><Download size={19}/><span>下载</span></button>{count>1&&<button onClick={()=>navigate(toggle)} aria-label={playing?'暂停放映':'开始放映'}>{playing?<Pause size={19}/>:<Play size={19}/>}<span>{playing?'暂停':'放映'}</span></button>}<button aria-label="关闭照片" onClick={()=>navigate(close)}><X size={24}/></button></div></div>
    <div className="viewer-spread"><div className="viewer-stage"><button className="viewer-prev" aria-label="上一张" disabled={count<2} onClick={()=>navigate(()=>move(-1))}><ChevronLeft/></button><figure key={photo.id}>{video?<VideoMemory photo={photo}/>:<CachedImage src={clearUrl||photo.url||peekPreviewSource(photo.id)||peekPreviewSource(photo.id,true)} alt={photo.caption || '我们的回忆'}/>}<figcaption>one little moment, forever ours.</figcaption></figure><button className="viewer-next" aria-label="下一张" disabled={count<2} onClick={()=>navigate(()=>move(1))}><ChevronRight/></button></div><aside className="viewer-paper" key={'story-'+photo.id}><span className="tape"/><span className="eyebrow">THAT DAY, WITH YOU</span><time>{photo.taken_on?.replaceAll('-',' / ') || '拍摄日期待补充'}</time><p className="viewer-province">{photo.province_code && provinceName(photo.province_code)}</p><h2>{/^([a-f0-9]{20,}|IMG[_\d])/i.test(photo.caption) ? '这一刻，刚好有你。' : photo.caption || '想记住的某一天'}</h2><VoicePlayer target={{photoId:photo.id}}/><div className="viewer-story"><p>{photo.story || '那一天的故事，还等着我们慢慢补上。'}</p></div><div className="viewer-sign"><Heart size={17}/><span>{author} 收藏的瞬间</span></div><div className="viewer-actions">{mine && <button onClick={()=>navigate(edit)}>编辑这段回忆</button>}<button onClick={download}><Download size={15}/> {video?'下载原视频':'下载原图'}</button></div><small className="viewer-save-hint">{video?'视频不自动播放；可使用播放器全屏观看':'手机打开原图后，可长按照片保存'}</small><small className="viewer-upload">上传于 {new Date(photo.created_at).toLocaleString('zh-CN')}</small>{!playing&&<PhotoReplies photoId={photo.id} guard={guard}/>}</aside></div>
    <div className="viewer-bottom"><span>按左右方向键翻页 · Esc 返回</span><span>{playing?'正在缓缓翻阅我们的故事…':'有些瞬间，值得多停留一会儿。'}</span></div>
  </div>,document.body)
}

