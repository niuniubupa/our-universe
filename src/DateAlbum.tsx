import {isVideoType} from '../supabase/functions/_shared/media-files'
import {MediaImage} from './MediaImage'
import {WindowBlock} from './MediaWindow'
import { VoicePlayer } from './VoiceNotes'
import {useEffect,useState} from 'react'
import {supabase} from './lib'
import { Heart, Trash2 } from 'lucide-react'
import type { Photo } from './lib'
import { provinceName } from './provinces'
import { groupPhotosByDate } from './photo-groups'

export function DateAlbum({ photos, busy, author, open, edit, archive, pin, isPinned, focusId }: {
  focusId?:string; photos: Photo[]; ownerId: string; busy: boolean;
  author: (id: string) => string; open: (index: number) => void;
  pin: (photo:Photo)=>void; isPinned:(photo:Photo)=>boolean; edit: (photo: Photo) => void; archive: (id: string) => void
}) {
  const groups = groupPhotosByDate(photos)
  return <div className="dated-album">{groups.map(({date,items}) => <section className="album-day" key={date || 'undated'} aria-label={date || '待补充日期'}>
    <header className="album-day-heading"><div className="day-stamp">{date ? <><strong>{date.slice(8,10)}</strong><span>{date.slice(0,4)} / {date.slice(5,7)}</span></> : <><Heart size={24}/><span>某一天</span></>}</div><div><span className="eyebrow">{date ? 'A DAY IN OUR STORY' : 'MEMORIES WITHOUT A DATE'}</span><h2>{date ? `${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日的我们` : '还有一些，等我们补上日期'}</h2></div><span className="day-photo-count">{items.length} 张回忆</span></header>
    {Array.from({length:Math.ceil(items.length/12)},(_,chunk)=><WindowBlock cacheKey={items[chunk*12].photo.id} key={items[chunk*12].photo.id} eager={date===groups[0].date&&chunk===0||items.slice(chunk*12,chunk*12+12).some(item=>item.photo.id===focusId)}><AlbumChunk items={items.slice(chunk*12,chunk*12+12)} busy={busy} author={author} open={open} edit={edit} archive={archive} pin={pin} isPinned={isPinned}/></WindowBlock>)}
  </section>)}</div>
}


function AlbumChunk({items,busy,author,open,edit,archive,pin,isPinned}:{items:{photo:Photo;index:number}[];busy:boolean;author:(id:string)=>string;open:(index:number)=>void;edit:(p:Photo)=>void;archive:(id:string)=>void;pin:(photo:Photo)=>void;isPinned:(photo:Photo)=>boolean}){
  const [voices,setVoices]=useState<Record<string,{id:string;duration:number}>>({})
  const [voiceError,setVoiceError]=useState(false)
  const [voiceVersion,setVoiceVersion]=useState(0)
  const photoIds=items.map(({photo})=>photo.id).join(',')
  useEffect(()=>{const refresh=()=>setVoiceVersion(value=>value+1);window.addEventListener('voice-notes-changed',refresh);return()=>window.removeEventListener('voice-notes-changed',refresh)},[])
  useEffect(()=>{
    let alive=true;setVoiceError(false);setVoices({})
    const ids=photoIds.split(',').filter(Boolean)
    if(!ids.length)return
    void (async()=>{
      const notes:Record<string,{id:string;duration:number}>={}
      for(let start=0;start<ids.length;start+=100){
        const {data,error}=await supabase.from('voice_notes').select('id,photo_id,duration').in('photo_id',ids.slice(start,start+100)).eq('ready',true).is('deleted_at',null)
        if(error){if(alive)setVoiceError(true);return}
        for(const note of data||[])notes[note.photo_id]=note
      }
      if(alive)setVoices(notes)
    })()
    return()=>{alive=false}
  },[photoIds,voiceVersion])
  return <>{voiceError&&<p className="voice-error">语音暂不可用<button onClick={()=>setVoiceVersion(x=>x+1)}>重试</button></p>}<div className="gallery polaroid">{items.map(({photo:p,index}) => <article data-unread-id={p.id} className="photo-card" key={p.id}><button className="photo-open" onClick={() => open(index)}><MediaImage photo={p}/>{isVideoType(p.content_type)&&<span className="album-video-label">▶ 视频 · {Math.floor((p.duration||0)/60)}:{String(Math.floor((p.duration||0)%60)).padStart(2,'0')}</span>}<strong>{p.caption || '想记住的这一刻'}</strong><small>{author(p.owner_id)} 收藏的瞬间{p.province_code && ' · '+provinceName(p.province_code)}</small></button>{p.story && <p className="album-story">{p.story.slice(0,90)}{p.story.length>90 && '…'}</p>}<VoicePlayer target={{photoId:p.id}} knownNote={voices[p.id]||null}/><div className="photo-card-actions"><button className="edit-photo" disabled={busy} aria-pressed={isPinned(p)} onClick={()=>pin(p)}>{isPinned(p)?'取消置顶':'置顶'}</button><button className="edit-photo" disabled={busy} onClick={() => edit(p)}>编辑信息</button><button className="photo-trash-action" disabled={busy} aria-label={'移入回收站：'+(p.caption||'这张照片')} onClick={() => archive(p.id)}><Trash2 size={14}/>移入回收站</button></div></article>)}</div></>
}
