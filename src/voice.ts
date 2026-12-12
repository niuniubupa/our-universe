import {supabase,explain} from './lib'
export type VoiceTarget={photoId?:string;entryId?:string;replyId?:string}
export type VoiceDraft={id:string;blob:Blob;duration:number;uploaded?:boolean}
export const voiceTime=(seconds:number)=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`
async function access(body:Record<string,unknown>){
 const {data,error}=await supabase.functions.invoke('voice-access',{body})
 if(error){let detail='';try{detail=(await error.context?.json())?.error||''}catch{}throw new Error(detail||'语音接口连接失败，请检查网络后重试')}
 if(!data || data.error)throw new Error(data?.error||'语音接口返回空响应')
 return data
}
export async function readVoice(id:string){return (await access({action:'read',id})).url as string}
export async function saveVoice(target:VoiceTarget,draft:VoiceDraft|null|undefined){
 if(draft===undefined)return
 if(draft===null){const {error}=await supabase.rpc('remove_voice_note',{photo:target.photoId||null,entry:target.entryId||null});if(error)throw new Error(explain(error))}
 else{
  const session=await supabase.auth.getSession();const identity=session.data.session?.user.id
  if(!identity)throw new Error('请先登录再保存语音')
  if(draft.uploaded){await access({action:'finalize',id:draft.id});window.dispatchEvent(new Event('voice-notes-changed'));return}
  const spec=await access({action:'upload',...target,id:draft.id,contentType:draft.blob.type,size:draft.blob.size,duration:draft.duration})
  if(!spec.ready){
   const form=new FormData();for(const [key,value] of Object.entries(spec.upload.fields))form.append(key,String(value));form.append('file',draft.blob,'voice')
   const response=await fetch(spec.upload.url,{method:'POST',body:form,signal:AbortSignal.timeout(120000)})
   if(!response.ok)throw new Error(`语音上传失败（HTTP ${response.status}），请重试保存`)
   if((await supabase.auth.getSession()).data.session?.user.id!==identity)throw new Error('登录账号已变化，请重新保存语音')
   draft.uploaded=true
   await access({action:'finalize',id:draft.id})
  }
 }
 window.dispatchEvent(new Event('voice-notes-changed'))
}
