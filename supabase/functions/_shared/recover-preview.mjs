import {objectKey,signedRead,uploadPolicy} from './oss.mjs'
export async function recoverPreview(config,photo,fetcher=fetch){
 const original=objectKey(photo.owner_id,photo.id,'original'),preview=objectKey(photo.owner_id,photo.id,'preview');
 const head=await fetcher(await signedRead(config,preview,'HEAD'),{method:'HEAD',signal:AbortSignal.timeout(15000)});
 if(head.ok)return null;
 if(head.status!==404)throw new Error(`检查预览图失败（OSS ${head.status}），请稍后重试`);
 if(!['image/jpeg','image/png','image/webp'].includes(photo.content_type))throw new Error('视频封面尚未上传，请在上传窗口重试该视频');
 const source=await fetcher(await signedRead(config,original,'HEAD'),{method:'HEAD',signal:AbortSignal.timeout(15000)});
 if(source.status===404)throw new Error('原图还未上传完整，请在上传窗口重试；若已关闭窗口，请重新选择原照片');
 if(!source.ok||Number(source.headers.get('content-length'))!==photo.size)throw new Error('原图尚未验证完整，不能恢复，请重试上传原照片');
 const response=await fetcher(await signedRead(config,original,'GET',Date.now(),300,'image/resize,m_lfit,w_1400,h_1400/format,webp'),{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error('云端生成预览图失败，请稍后重试恢复');
 const blob=await response.blob();
 if(blob.type.split(';')[0]!=='image/webp'||!blob.size||blob.size>4194304)throw new Error('生成的预览图格式或大小不符合要求');
 const spec=await uploadPolicy(config,preview,'image/webp',blob.size),form=new FormData();
 for(const [key,value]of Object.entries(spec.fields))form.append(key,value);
 form.append('file',blob,'preview.webp');
 const uploaded=await fetcher(spec.url,{method:'POST',body:form,signal:AbortSignal.timeout(30000)});
 if(!uploaded.ok)throw new Error(`补传预览图失败（OSS ${uploaded.status}），请稍后重试`);
 return blob.size;
}
