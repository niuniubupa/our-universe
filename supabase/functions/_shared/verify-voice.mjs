import {signedRead} from './oss.mjs';
import {voiceObjectKey,voiceType} from './voice.mjs';

// Keep verification mandatory; retry transient cross-region OSS connections only.
export async function verifyVoiceObject(config,note,options={}){
 const {fetcher=fetch,attempts=3,timeoutMs=20000,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}=options;
 let failure={ok:false,reason:'upstream',status:0};
 for(let attempt=0;attempt<attempts;attempt++){
  try{
   const url=await signedRead(config,voiceObjectKey(note.owner_id,note.id),'GET');
   const response=await fetcher(url,{method:'GET',headers:{Range:'bytes=0-0','Accept-Encoding':'identity'},signal:AbortSignal.timeout(timeoutMs)});
   // HEAD can stall on the cross-region route. A one-byte GET proves readability
   // and reports the full object's size in Content-Range without downloading it.
   const range=response.headers.get('content-range');
   const total=response.status===206 && range?.match(/^bytes 0-0\/(\d+)$/i);
   const actualSize=response.status===206?(total?Number(total[1]):NaN):Number(response.headers.get('content-length'));
   await response.body?.cancel();
   if(response.ok){
    if(actualSize!==note.size)return {ok:false,reason:'size',status:response.status};
    if(voiceType(response.headers.get('content-type'))!==note.content_type)return {ok:false,reason:'type',status:response.status};
    return {ok:true,reason:'verified',status:response.status};
   }
   failure={ok:false,reason:'upstream',status:response.status};
   if(response.status!==429 && response.status<500)return failure;
  }catch(error){failure={ok:false,reason:error?.name==='TimeoutError'||error?.name==='AbortError'?'timeout':'network',status:0};}
  if(attempt<attempts-1)await delay(500*(attempt+1));
 }
 return failure;
}
