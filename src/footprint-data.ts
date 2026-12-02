import type { Photo } from './lib'
import { validProvince } from './provinces.ts'
export function groupProvincePhotos(photos:Photo[]){
 const groups=new Map<string,Photo[]>()
 for(const photo of photos)if(photo.ready && validProvince(photo.province_code))groups.set(photo.province_code,[...(groups.get(photo.province_code)||[]),photo])
 for(const items of groups.values())items.sort((a,b)=>(b.taken_on||'').localeCompare(a.taken_on||'') || b.created_at.localeCompare(a.created_at))
 return groups
}
export function mapPoint(coordinate:number[]):[number,number]{
 const mercator=(lat:number)=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))
 return [20+(coordinate[0]-73)/63*860,20+(mercator(54)-mercator(coordinate[1]))/(mercator(54)-mercator(3))*720]
}
export function geometryPath(geometry:{type:string;coordinates:number[][][] | number[][][][]}){
 const polygons=geometry.type==='Polygon'?[geometry.coordinates as number[][][]]:geometry.coordinates as number[][][][]
 return polygons.map(polygon=>polygon.map(ring=>ring.map((point,i)=>{const [x,y]=mapPoint(point);return `${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)}`}).join(' ')+'Z').join(' ')).join(' ')
}
