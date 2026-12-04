export class PreviewSources{
 private owner:string|null=null
 private sources=new Map<string,string>()
 setOwner(owner:string|null){if(owner!==this.owner){this.owner=owner;this.sources.clear()}}
 get(id:string,full=false){return this.owner?this.sources.get((full?'full:':'thumb:')+id):undefined}
 remember(urls:Record<string,string>,full=false){if(!this.owner)return;for(const [id,url]of Object.entries(urls)){const key=(full?'full:':'thumb:')+id;this.sources.delete(key);this.sources.set(key,url)}while(this.sources.size>600)this.sources.delete(this.sources.keys().next().value!)}
 clear(){this.sources.clear()}
}
export function cachedFirst<T>(items:readonly T[],cached:(item:T)=>boolean){return [...items.filter(cached),...items.filter(item=>!cached(item))]}
