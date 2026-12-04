import {JournalVoiceCache,journalVoiceIdentity} from './journal-voice-cache'
import {createContext,useContext,useEffect,useMemo,useState} from 'react'
import type {ReactNode} from 'react'
import {supabase,type Photo} from './lib'
import {readVoice} from './voice'
import {VoicePlayer} from './VoiceNotes'
import {uniqueJournalVoices,journalVoicesForPhotos,type JournalVoice} from './journal-dedup'

const EMPTY_NOTES=new Map<string,JournalVoice>()
const VoiceContext=createContext<{notes:ReadonlyMap<string,JournalVoice>;loading:boolean;error:boolean}|null>(null)
async function loadGroup(identity:string,signal:AbortSignal,hashes:Map<string,string>){
 const records=JSON.parse(identity) as string[][]
 if(!records.length)return new Map<string,JournalVoice>()
 const ids=records.map(record=>record[0]),dates=new Map(records.map(record=>[record[0],record[1]||record[0]]))
 const result=await supabase.from('voice_notes').select('id,photo_id,owner_id,size,duration,content_type').in('photo_id',ids).eq('ready',true).is('deleted_at',null).abortSignal(signal)
 if(result.error)throw result.error
 const order=new Map(ids.map((id,index)=>[id,index]))
 const notes=(result.data||[]).sort((a,b)=>order.get(a.photo_id)!-order.get(b.photo_id)!) as JournalVoice[]
 const unique=await uniqueJournalVoices(notes,dates,async note=>{
  if(signal.aborted)throw new Error('cancelled')
  const cached=hashes.get(note.id);if(cached)return cached
  const url=await readVoice(note.id)
  if(signal.aborted)throw new Error('cancelled')
  const response=await fetch(url,{signal})
  if(!response.ok)throw new Error('voice unavailable')
  const bytes=await response.arrayBuffer();if(bytes.byteLength!==note.size)throw new Error('incomplete voice')
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('')
  if(signal.aborted)throw new Error('cancelled')
  hashes.set(note.id,hash);if(hashes.size>100)hashes.delete(hashes.keys().next().value!);return hash
 })
 const key=(note:JournalVoice)=>JSON.stringify([dates.get(note.photo_id),note.owner_id,note.size,note.duration,note.content_type,hashes.get(note.id)])
 const canonical=new Map(unique.filter(note=>hashes.has(note.id)).map(note=>[key(note),note]))
 return new Map(notes.map(note=>[note.photo_id,hashes.has(note.id)?canonical.get(key(note))||note:note]))
}
export function JournalVoiceProvider({photos,prefetchGroups=[],userId,children}:{photos:Photo[];prefetchGroups?:Photo[][];userId:string;children:ReactNode}){
 const cache=useMemo(()=>{const hashes=new Map<string,string>();return new JournalVoiceCache((key,signal)=>loadGroup(key,signal,hashes))},[userId])
 const [version,setVersion]=useState(0),[,setResolved]=useState(0),[failed,setFailed]=useState('')
 const identity=journalVoiceIdentity(photos)
 const neighbors=JSON.stringify([...new Set(prefetchGroups.filter(group=>group.length).map(journalVoiceIdentity))].filter(key=>key!==identity).slice(0,2))
 useEffect(()=>()=>cache.clear(),[cache])
 useEffect(()=>{const change=()=>{cache.clear();setFailed('');setVersion(value=>value+1)};window.addEventListener('voice-notes-changed',change);return()=>window.removeEventListener('voice-notes-changed',change)},[cache])
 useEffect(()=>{
  let current=true;setFailed('')
  void cache.read(identity).then(()=>{if(current)setResolved(value=>value+1)}).catch(()=>{if(current)setFailed(identity)})
  return()=>{current=false}
 },[cache,identity,version])
 useEffect(()=>{
  let current=true
  const timer=setTimeout(()=>{void (async()=>{for(const key of JSON.parse(neighbors) as string[]){if(!current||document.hidden)break;try{await cache.read(key)}catch{/* The visible page will retry if needed. */}}})()},400)
  return()=>{current=false;clearTimeout(timer)}
 },[cache,neighbors,version])
 const notes=cache.peek(identity),state=useMemo(()=>({notes:notes??EMPTY_NOTES,loading:notes===undefined&&failed!==identity,error:failed===identity}),[notes,failed,identity])
 return <VoiceContext.Provider value={state}>{children}</VoiceContext.Provider>
}
export function JournalPhotoVoices({photos}:{photos:Photo[]}){
 const state=useContext(VoiceContext)
 if(!state||state.error)return <>{photos.map(photo=><VoicePlayer key={photo.id} target={{photoId:photo.id}}/>)}</>
 if(state.loading)return <span className="journal-voice-loading" role="status" aria-label="正在准备语音"/>
 return <>{journalVoicesForPhotos(photos.map(photo=>photo.id),state.notes).map(note=><VoicePlayer key={note.id} target={{photoId:note.photo_id}} knownNote={note}/>)}</>
}
