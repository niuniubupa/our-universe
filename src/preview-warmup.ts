import {decodePhoto} from './CachedImage'
import {media,photoCacheVersion} from './lib'
import {PreviewWarmupQueue,canWarmPreviews} from './preview-preload'
const queue=new PreviewWarmupQueue({read:(ids,full)=>media({action:'read',ids,fullPreview:full}),load:url=>decodePhoto(url)})
export function schedulePreviewWarmup(ids:readonly string[],full=false){
 const version=photoCacheVersion()
 return queue.schedule(ids,full,()=>version===photoCacheVersion()&&canWarmPreviews(document.hidden,(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection))
}
