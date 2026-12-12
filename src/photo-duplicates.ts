// Only exact byte matches are called identical. Legacy photos may only have
// the original filename (stored as caption) and file size.
export type ExistingPhoto={file_sha256?:string|null;size:number;caption:string}
export function duplicateHint(file:File,digest:string|undefined,seen:ExistingPhoto[],earlier:Set<string>){
 if(digest&&earlier.has(digest))return '与本批前面的照片相同'
 if(digest&&seen.some(p=>p.file_sha256===digest))return '相册已有相同照片'
 if(seen.some(p=>(!p.file_sha256||!digest)&&p.size===file.size&&p.caption===file.name.replace(/\.[^.]+$/,'').slice(0,200)))return '相册中有同名同大小照片'
 return ''
}
export async function photoDigest(file:File){
 if(!crypto.subtle||file.size>20*1024*1024)return
 const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
}
