import {shuffled} from './random-photos.ts'
export type LoginPicture={id:string;url:string}
export function uniqueLoginPhotos(pool:readonly LoginPicture[]){
 const ids=new Set<string>(),sources=new Set<string>()
 return pool.filter(photo=>{
  const source=photo.url.split('?')[0]
  if(!photo.id||!photo.url||ids.has(photo.id)||sources.has(source))return false
  ids.add(photo.id);sources.add(source);return true
 })
}
export function fillLoginTiles(pool:readonly LoginPicture[],previous:readonly LoginPicture[]=[],limit=48,random=Math.random){
 const unique=uniqueLoginPhotos(pool),byId=new Map(unique.map(p=>[p.id,p])),retained:LoginPicture[]=[],used=new Set<string>()
 for(const old of previous){const photo=byId.get(old.id);if(photo&&!used.has(photo.id)){retained.push(photo);used.add(photo.id)}}
 return [...retained,...shuffled(unique.filter(photo=>!used.has(photo.id)),random)].slice(0,Math.min(limit,unique.length))
}
export function replaceLoginTile(tiles:readonly LoginPicture[],index:number,ready:readonly LoginPicture[],visible:ReadonlySet<number>,blocked:ReadonlySet<string>,seen:ReadonlySet<string>,ratios:ReadonlyMap<string,number>,frameRatio:number,random=Math.random){
 const current=tiles[index];if(!current)return null
 const used=new Set(tiles.map(photo=>photo.id))
 const eligible=uniqueLoginPhotos(ready).filter(photo=>photo.id!==current.id&&!blocked.has(photo.id))
 let choices=eligible.filter(photo=>!used.has(photo.id)),swapIndex=-1
 if(!choices.length){
  // With a small pool, exchange with an off-screen frame instead of duplicating a visible photo.
  choices=eligible.filter(photo=>tiles.some((tile,i)=>i!==index&&tile.id===photo.id&&!visible.has(i)))
 }
 if(!choices.length)return null
 const fresh=choices.filter(photo=>!seen.has(photo.id));if(fresh.length)choices=fresh
 const difference=(photo:LoginPicture)=>Math.abs(Math.log((ratios.get(photo.id)||frameRatio)/frameRatio))
 const similar=choices.filter(photo=>difference(photo)<.3)
 choices=similar.length?similar:[...choices].sort((a,b)=>difference(a)-difference(b)).slice(0,1)
 const replacement=choices[Math.floor(random()*choices.length)]
 swapIndex=tiles.findIndex(photo=>photo.id===replacement.id)
 const next=[...tiles];next[index]=replacement
 if(swapIndex>=0)next[swapIndex]=current
 return {tiles:next,changedIds:[current.id,replacement.id]}
}
