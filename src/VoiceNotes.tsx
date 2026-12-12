import {useEffect,useRef,useState} from 'react'
import {Mic,Square,Trash2,Volume2} from 'lucide-react'
import {supabase,explain} from './lib'
import {readVoice,voiceTime,type VoiceTarget,type VoiceDraft} from './voice'
import './voice-notes.css'

export function VoicePlayer({target,onFound,knownNote}:{target:VoiceTarget;onFound?:(found:boolean)=>void;knownNote?:{id:string;duration:number}|null}){
 const [note,setNote]=useState<{id:string;duration:number}>()
 const [version,setVersion]=useState(0)
 const [url,setUrl]=useState('')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const activeNote=knownNote!==undefined?knownNote||undefined:note
 const alive=useRef(true),request=useRef(0)
 useEffect(()=>{alive.current=true;const changed=()=>setVersion(n=>n+1);window.addEventListener('voice-notes-changed',changed);return()=>{alive.current=false;request.current++;window.removeEventListener('voice-notes-changed',changed)}},[])
 useEffect(()=>{
  let current=true;request.current++;setUrl('');setNote(undefined);setError('');setBusy(false)
  if(knownNote!==undefined){onFound?.(!!knownNote);return()=>{current=false}}
  const query=supabase.from('voice_notes').select('id,duration').eq('ready',true).is('deleted_at',null)
  const result=target.replyId?query.eq('reply_id',target.replyId):target.photoId?query.eq('photo_id',target.photoId):query.eq('entry_id',target.entryId||'')
  void result.maybeSingle().then(({data,error})=>{if(!current)return;if(error){setError('语音暂时无法读取，请稍后重试');return}setNote(data||undefined);onFound?.(!!data)})
  return()=>{current=false}
 },[target.photoId,target.entryId,target.replyId,version,knownNote!==undefined,knownNote?.id,knownNote?.duration])
 async function listen(){if(!activeNote)return;const token=++request.current;setBusy(true);setError('');try{const signed=await readVoice(activeNote.id);if(alive.current && token===request.current)setUrl(signed)}catch(reason){if(alive.current)setError(explain(reason))}finally{if(alive.current)setBusy(false)}}
 if(!activeNote)return error?<small className="voice-error">{error}</small>:null
 return <div className="voice-player">{url?<audio key={url} src={url} controls autoPlay preload="none" aria-label="已保存的语音" onError={()=>{setUrl('');setError('播放链接已过期或网络异常，请重新点击收听')}}/>:<button type="button" disabled={busy} onClick={()=>void listen()}><Volume2 size={16}/>{busy?'正在打开语音…':`听听那时的声音 · ${voiceTime(activeNote.duration)}`}</button>}{error && <small className="voice-error">{error}</small>}</div>
}

export function VoiceEditor({value,onChange,target,disabled,onRecording,onExisting}:{value:VoiceDraft|null|undefined;onChange:(draft:VoiceDraft|null)=>void;target?:VoiceTarget;disabled?:boolean;onRecording?:(recording:boolean)=>void;onExisting?:(found:boolean)=>void}){
 const [recording,setRecording]=useState(false),[asking,setAsking]=useState(false),[seconds,setSeconds]=useState(0),[error,setError]=useState(''),[preview,setPreview]=useState(''),[hasExisting,setHasExisting]=useState(false)
 const recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setInterval>|undefined>(undefined),alive=useRef(true)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clearInterval(timer.current);if(recorder.current){recorder.current.onstop=null;recorder.current.ondataavailable=null;if(recorder.current.state!=='inactive')recorder.current.stop()}stream.current?.getTracks().forEach(track=>track.stop());onRecording?.(false)}},[])
 useEffect(()=>{if(!value){setPreview('');return}const url=URL.createObjectURL(value.blob);setPreview(url);return()=>URL.revokeObjectURL(url)},[value])
 function stop(){if(recorder.current?.state==='recording')recorder.current.stop()}
 async function start(){
  setError('')
  if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined'){setError('当前浏览器暂不支持录音，请使用 HTTPS 页面上的新版 Chrome、Edge 或 Safari');return}
  setAsking(true);onRecording?.(true)
  try{
   const audio=await navigator.mediaDevices.getUserMedia({audio:true});if(!alive.current){audio.getTracks().forEach(track=>track.stop());return}stream.current=audio
   const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(type=>MediaRecorder.isTypeSupported(type))
   if(!mime)throw new Error('当前浏览器没有可用的录音格式，请换一个浏览器试试')
   const next=new MediaRecorder(audio,{mimeType:mime,audioBitsPerSecond:64000});recorder.current=next
   const chunks:Blob[]=[];let size=0;const started=Date.now()
   next.ondataavailable=event=>{if(event.data.size){chunks.push(event.data);size+=event.data.size;if(size>=8388608)stop()}}
   next.onstop=()=>{
    clearInterval(timer.current);audio.getTracks().forEach(track=>track.stop());if(!alive.current)return
    setRecording(false);onRecording?.(false)
    const blob=new Blob(chunks,{type:next.mimeType.split(';')[0]});const duration=Math.min(180,Math.max(.1,Math.round((Date.now()-started)/100)/10))
    if(!blob.size || blob.size>8388608){setError('录音文件为空或超过 8MB，请重新录制');return}
    onChange({id:crypto.randomUUID(),blob,duration})
   }
   next.onerror=()=>{stop();setError('录音中断，请试听后决定是否重录')}
   next.start(1000);setSeconds(0);setRecording(true)
   timer.current=setInterval(()=>{const elapsed=(Date.now()-started)/1000;setSeconds(Math.floor(elapsed));if(elapsed>=180)stop()},250)
  }catch(reason){stream.current?.getTracks().forEach(track=>track.stop());onRecording?.(false);setError(reason instanceof DOMException && reason.name==='NotAllowedError'?'麦克风权限未开启，请在浏览器中允许录音后重试':reason instanceof DOMException && reason.name==='NotFoundError'?'没有找到可用的麦克风':explain(reason))}finally{if(alive.current)setAsking(false)}
 }
 return <section className="voice-editor" aria-label="录下想说的话"><div className="voice-heading"><Mic size={17}/><strong>把声音也留在这里</strong><small>最长 3 分钟</small></div>{value===undefined && target && <VoicePlayer target={target} onFound={found=>{setHasExisting(found);onExisting?.(found)}}/>}<div className={'voice-record-controls '+(recording?'is-recording':'')}>{recording?<><span className="voice-record-dot"/><time aria-live="off">{voiceTime(seconds)} / 3:00</time><button type="button" onClick={stop}><Square size={14}/>停止录音</button></>:<button type="button" disabled={disabled||asking} onClick={()=>void start()}><Mic size={15}/>{asking?'正在请求麦克风…':value || hasExisting?'重新录制':'开始录音'}</button>}{!recording && !asking && (value || (value===undefined && hasExisting)) && <button type="button" disabled={disabled} onClick={()=>onChange(null)}><Trash2 size={14}/>删除语音</button>}</div>{preview && <audio key={preview} src={preview} controls preload="metadata" aria-label="试听新录音"/>}{value===null && <p className="voice-note">保存后将移除原有语音。</p>}<p className="voice-note">录好后可以试听，点击保存才会上传。只在你点击收听时播放。</p>{error && <p className="voice-error" role="alert">{error}</p>}</section>
}
