export function retainedPhotoIndex(id:string|undefined,photos:readonly {id:string}[]):number|null|undefined{
 if(id===undefined)return undefined
 const index=photos.findIndex(photo=>photo.id===id)
 return index<0?null:index
}
