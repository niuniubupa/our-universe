export type UniverseMode = 'heart' | 'wall' | 'sphere' | 'ring'
export type UniversePosition = { x:number; y:number; z:number; turn:number; tilt:number }
export const UNIVERSE_COUNT=60
export function universePosition(mode:UniverseMode,index:number,count=UNIVERSE_COUNT,phase=0):UniversePosition {
 const angle=(index/count+phase)*Math.PI*2
 if(mode==='heart')return {x:16*Math.sin(angle)**3*22,y:-(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle))*14,z:Math.cos(angle)*125,turn:Math.sin(angle)*16,tilt:Math.sin(angle*3)*5}
 if(mode==='wall')return {x:(index%10-4.5)*85,y:(Math.floor(index/10)-2.5)*79,z:Math.sin(index*.8)*16,turn:0,tilt:0}
 if(mode==='sphere'){
  const vertical=1-2*(index+.5)/count
  const radius=Math.sqrt(1-vertical*vertical)
  const longitude=index*Math.PI*(3-Math.sqrt(5))
  return {x:Math.cos(longitude)*radius*325,y:vertical*220,z:Math.sin(longitude)*radius*220,turn:Math.cos(longitude)*24,tilt:Math.sin(longitude)*7}
 }
 // Both rings surround the featured photograph in the same centred composition.
 const outerCount=Math.ceil(count/2)
 const outer=index<outerCount
 const ringCount=outer?outerCount:count-outerCount
 const ringIndex=outer?index:index-outerCount
 const ringAngle=(ringIndex/Math.max(1,ringCount)+phase*(outer?1:-1))*Math.PI*2+(outer?0:Math.PI/outerCount)
 const radius=outer?385:265
 return {x:Math.cos(ringAngle)*radius,y:15+Math.sin(ringAngle)*radius*.28,z:Math.sin(ringAngle)*radius*.63,turn:-Math.cos(ringAngle)*20,tilt:Math.cos(ringAngle)*2}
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
