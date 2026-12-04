export type UniverseMode = 'heart' | 'wall'
export type UniversePosition = { x:number; y:number; z:number; turn:number; tilt:number }
export const UNIVERSE_COUNT=60
const HEART_CURVES=[
 [[0,-100],[-105,-245],[-255,-100],[-150,35]],
 [[-150,35],[-115,95],[-45,165],[0,210]],
 [[0,210],[45,165],[115,95],[150,35]],
 [[150,35],[255,-100],[105,-245],[0,-100]],
]
export function universePosition(mode:UniverseMode,index:number,count=UNIVERSE_COUNT,phase=0,compact=false):UniversePosition {
 if(mode==='heart'){
  const leftCount=Math.ceil(count/2),left=index<leftCount
  const groupCount=left?leftCount:count-leftCount,groupIndex=left?index:index-leftCount
  const progress=((groupIndex/Math.max(1,groupCount)+phase)%1+1)%1
  // A deep notch and a long pointed base remain legible with photographs on the path.
  const segment=Math.min(3,Math.floor(progress*4)),t=progress*4-segment,u=1-t
  const curve=HEART_CURVES[segment]
  const point=(axis:number)=>u*u*u*curve[0][axis]+3*u*u*t*curve[1][axis]+3*u*t*t*curve[2][axis]+t*t*t*curve[3][axis]
  const x=point(0)*(compact?.72:1),y=point(1)
  const rotation=(left?-1:1)*.055,offset=(compact?105:145)*(left?-1:1)
  return {x:x*Math.cos(rotation)-y*Math.sin(rotation)+offset,y:x*Math.sin(rotation)+y*Math.cos(rotation),z:left?-6:6,turn:0,tilt:0}
 }
 if(mode==='wall'){const columns=compact?4:10,rows=Math.ceil(count/columns);return {x:(index%columns-(columns-1)/2)*(compact?132:85),y:(Math.floor(index/columns)-(rows-1)/2)*(compact?104:79),z:Math.sin(index*.8)*16,turn:0,tilt:0}}
 throw new Error('Unknown photo formation')
}
export function universeTransform(position:UniversePosition) {
 return `translate3d(${position.x}px,${position.y}px,${position.z}px) rotateY(${position.turn}deg) rotateZ(${position.tilt}deg)`
}
export function relationshipClock(startDate:string,now=Date.now()) {
 const start=Date.parse(startDate+'T00:00:00+08:00')
 if(!Number.isFinite(start) || now<start)return null
 const seconds=Math.floor((now-start)/1000)
 return {days:Math.floor(seconds/86400)+1,hours:Math.floor(seconds/3600)%24,minutes:Math.floor(seconds/60)%60,seconds:seconds%60}
}
