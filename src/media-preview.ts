import {isVideoType,uploadType} from '../supabase/functions/_shared/media-files'
import {thumbnail} from './lib'
export async function mediaPreview(file:File):Promise<{preview:Blob;duration?:number}>{
 const type=uploadType(file)
 if(!isVideoType(type))return {preview:await thumbnail(file)}
 if(file.size>104857600)throw new Error('每个视频最大 100MB')
 const video=document.createElement('video'),url=URL.createObjectURL(file)
 video.preload='auto';video.muted=true;video.playsInline=true
 return new Promise((resolve,reject)=>{
  const clean=()=>{clearTimeout(timeout);video.onloadedmetadata=null;video.onseeked=null;video.onerror=null;video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
  const fail=(message:string)=>{clean();reject(new Error(message))}
  const timeout=setTimeout(()=>fail('读取视频封面超时，请换一个文件或先转为 MP4'),45000)
  video.onerror=()=>fail('浏览器无法读取这个视频编码，请转成 H.264 编码的 MP4 后上传')
  video.onloadedmetadata=()=>{
   if(!Number.isFinite(video.duration)||video.duration<=0||video.duration>600){fail('视频需要有有效时长，最长 10 分钟');return}
   video.currentTime=Math.min(.15,video.duration/2)
  }
  video.onseeked=()=>{
   try{
    const duration=video.duration,w=video.videoWidth,h=video.videoHeight
    if(!w||!h)throw new Error('视频画面为空')
    const canvas=document.createElement('canvas'),ratio=Math.min(1,1000/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio))
    canvas.getContext('2d')!.drawImage(video,0,0,canvas.width,canvas.height)
    canvas.toBlob(blob=>{if(blob){clean();resolve({preview:blob,duration})}else fail('无法生成视频封面')},'image/webp',.8)
   }catch{fail('无法生成视频封面，请转成 MP4 后重试')}
  }
  video.src=url
 })
}
