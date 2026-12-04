export const IMAGE_TYPES=['image/jpeg','image/png','image/webp']
export const VIDEO_TYPES=['video/mp4','video/webm','video/quicktime']
export function isVideoType(type=''){return VIDEO_TYPES.includes(type)}
export function uploadType(file:{type:string;name:string}){
 if(file.type&&file.type!=='application/octet-stream')return file.type
 return ({mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm'} as Record<string,string>)[file.name.split('.').pop()?.toLowerCase()||'']||file.type
}
export function validMediaUpload(type:string,size:number,previewSize:number,duration?:number){
 const video=isVideoType(type)
 return (video||IMAGE_TYPES.includes(type))&&Number.isInteger(size)&&size>0&&size<=(video?104857600:20971520)&&Number.isInteger(previewSize)&&previewSize>0&&previewSize<=4194304&&(!video||typeof duration==='number'&&Number.isFinite(duration)&&duration>0&&duration<=600)
}
