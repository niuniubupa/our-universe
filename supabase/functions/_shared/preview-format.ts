// Canvas may return PNG when the requested WebP encoder is unavailable (Safari).
export function previewContentType(value:unknown){
 const type=value===undefined?'image/webp':value
 if(type!=='image/webp'&&type!=='image/png')throw new Error('预览图格式不受支持，请重新选择照片')
 return type
}
