import { CachedImage } from './CachedImage'
import { VoicePlayer } from './VoiceNotes'
import {useEffect,useState} from 'react'
import {supabase} from './lib'
import { Heart, Trash2 } from 'lucide-react'
import type { Photo } from './lib'
import { provinceName } from './provinces'
import { groupPhotosByDate } from './photo-groups'

export function DateAlbum({ photos, coverId, busy, author, open, cover, edit, archive }: {
  photos: Photo[]; ownerId: string; coverId: string | null; busy: boolean;
  author: (id: string) => string; open: (index: number) => void; cover: (id: string) => void;
  edit: (photo: Photo) => void; archive: (id: string) => void
}) {
  const groups = groupPhotosByDate(photos)
  const [voices,setVoices]=useState<Record<string,{id:string;duration:number}>>({})
  const [voiceError,setVoiceError]=useState(false)
  const [voiceVersion,setVoiceVersion]=useState(0)
  const photoIds=photos.map(photo=>photo.id).join(',')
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
  return <div className="dated-album">{voiceError && <p className="voice-error">语音列表暂时无法读取。<button onClick={()=>setVoiceVersion(value=>value+1)}>重试</button></p>}{groups.map(({date,items}) => <section className="album-day" key={date || 'undated'} aria-label={date || '待补充日期'}>
    <header className="album-day-heading"><div className="day-stamp">{date ? <><strong>{date.slice(8,10)}</strong><span>{date.slice(0,4)} / {date.slice(5,7)}</span></> : <><Heart size={24}/><span>某一天</span></>}</div><div><span className="eyebrow">{date ? 'A DAY IN OUR STORY' : 'MEMORIES WITHOUT A DATE'}</span><h2>{date ? `${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日的我们` : '还有一些，等我们补上日期'}</h2></div><span className="day-photo-count">{items.length} 张回忆</span></header>
    <div className="gallery polaroid">{items.map(({photo:p,index}) => <article className="photo-card" key={p.id}><button className="photo-open" onClick={() => open(index)}><CachedImage src={p.url} alt={p.caption} loading="lazy"/><strong>{p.caption || '想记住的这一刻'}</strong><small>{author(p.owner_id)} 收藏的瞬间{p.province_code && ' · '+provinceName(p.province_code)}</small></button>{p.story && <p className="album-story">{p.story.slice(0,90)}{p.story.length>90 && '…'}</p>}<VoicePlayer target={{photoId:p.id}} knownNote={voices[p.id]||null}/><div className="photo-card-actions"><button className="cover-choice" disabled={busy} onClick={() => cover(p.id)}>{coverId===p.id ? '♡ 我们的封面' : '设为故事封面'}</button><button className="edit-photo" disabled={busy} onClick={() => edit(p)}>编辑信息</button><button className="photo-trash-action" disabled={busy} aria-label={'移入回收站：'+(p.caption||'这张照片')} onClick={() => archive(p.id)}><Trash2 size={14}/>移入回收站</button></div></article>)}</div>
  </section>)}</div>
}

