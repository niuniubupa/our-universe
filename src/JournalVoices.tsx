import {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {supabase,type Photo} from './lib'
import {readVoice} from './voice'
import {VoicePlayer} from './VoiceNotes'
import {uniqueJournalVoices,journalVoicesForPhotos,type JournalVoice} from './journal-dedup'

const VoiceContext=createContext<{notes:Map<string,JournalVoice>;loading:boolean;error:boolean}|null>(null)
export function JournalVoiceProvider({photos,children}:{photos:Photo[];children:ReactNode}){
 const [state,setState]=useState({notes:new Map<string,JournalVoice>(),loading:true,error:false}),[version,setVersion]=useState(0)
 const hashes=useRef(new Map<string,string>())
 const identity=JSON.stringify(photos.filter(photo=>photo.ready).map(photo=>[photo.id,photo.taken_on||'',photo.owner_id]))
 const records=useMemo(()=>JSON.parse(identity) as string[][],[identity])
 useEffect(()=>{const change=()=>setVersion(value=>value+1);window.addEventListener('voice-notes-changed',change);return()=>window.removeEventListener('voice-notes-changed',change)},[])
 useEffect(()=>{
  let current=true;const controller=new AbortController()
  setState({notes:new Map(),loading:true,error:false})
  async function load(){
   if(!records.length){if(current)setState({notes:new Map(),loading:false,error:false});return}
   const ids=records.map(record=>record[0]),dates=new Map(records.map(record=>[record[0],record[1]||record[0]]))
   const result=await supabase.from('voice_notes').select('id,photo_id,owner_id,size,duration,content_type').in('photo_id',ids).eq('ready',true).is('deleted_at',null).abortSignal(controller.signal)
   if(result.error)throw result.error
   const order=new Map(ids.map((id,index)=>[id,index]))
   const notes=(result.data||[]).sort((a,b)=>order.get(a.photo_id)!-order.get(b.photo_id)!) as JournalVoice[]
   const unique=await uniqueJournalVoices(notes,dates,async note=>{
    if(controller.signal.aborted)throw new Error('cancelled')
    const cached=hashes.current.get(note.id);if(cached)return cached
    const url=await readVoice(note.id)
    if(controller.signal.aborted)throw new Error('cancelled')
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok)throw new Error('voice unavailable')
    const bytes=await response.arrayBuffer();if(bytes.byteLength!==note.size)throw new Error('incomplete voice')
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('')
    hashes.current.set(note.id,hash);if(hashes.current.size>100)hashes.current.delete(hashes.current.keys().next().value!);return hash
   })
   const key=(note:JournalVoice)=>JSON.stringify([dates.get(note.photo_id),note.owner_id,note.size,note.duration,note.content_type,hashes.current.get(note.id)])
   const canonical=new Map(unique.filter(note=>hashes.current.has(note.id)).map(note=>[key(note),note]))
   // Each photo group can access its shared recording. Deduplicate buttons
   // within that group, never suppress a later group's own recording.
   if(current)setState({notes:new Map(notes.map(note=>[note.photo_id,hashes.current.has(note.id)?canonical.get(key(note))||note:note])),loading:false,error:false})
  }
  void load().catch(()=>{if(current)setState({notes:new Map(),loading:false,error:true})})
  return()=>{current=false;controller.abort()}
 },[records,version])
 return <VoiceContext.Provider value={state}>{children}</VoiceContext.Provider>
}
export function JournalPhotoVoices({photos}:{photos:Photo[]}){
 const state=useContext(VoiceContext)
 if(!state||state.error)return <>{photos.map(photo=><VoicePlayer key={photo.id} target={{photoId:photo.id}}/>)}</>
 if(state.loading)return <small className="muted">正在整理语音…</small>
 return <>{journalVoicesForPhotos(photos.map(photo=>photo.id),state.notes).map(note=><VoicePlayer key={note.id} target={{photoId:note.photo_id}} knownNote={note}/>)}</>
}
