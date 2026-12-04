import {universePosition} from './photo-universe.ts'

export type ReferenceMode='heart'|'wall'|'cluster'
export type ReferenceTile={x:number;y:number;depth:number;width:number;height:number;turn:number;tilt:number;opacity:number}
export const REFERENCE_TRANSITION=1800
export const WALL_CYCLE=6500
export const wallColumns=(compact=false)=>compact?6:10
export const referenceCardCount=(mode:ReferenceMode,compact=false)=>mode==='wall'?wallColumns(compact)*5:compact?(mode==='heart'?48:36):90
export const wallPage=(time:number,column:number)=>Math.max(0,Math.floor((time-column*90+1000)/WALL_CYCLE))
const fraction=(n:number)=>n-Math.floor(n)
const seed=(i:number)=>fraction(Math.sin((i+1)*127.1)*43758.5453)

export function referencePosition(mode:ReferenceMode,index:number,time=0,compact=false):ReferenceTile{
 if(mode==='heart'){
  const count=referenceCardCount(mode,compact)
  const p=universePosition('heart',index,count,time/120000,false)
  // The source is a slanted, shallow 3D sculpture; the right side is closer.
  const depth=p.x*1.1+Math.sin(index/(count/2)*Math.PI*2+time/19000)*95
  const perspective=900/(900-depth)
  const fit=(compact?.72:1)*1.16
  return {x:(p.x*.78*perspective-95)*fit,y:(p.y*.7-3)*perspective*fit,depth,width:58*perspective*fit,height:80*perspective*fit,turn:-9+Math.sin(index*.3)*3,tilt:Math.sin(index*.7)*2,opacity:1}
 }
 if(mode==='wall'){
  const columns=wallColumns(compact),row=Math.floor(index/columns),column=index%columns
  const local=((time-column*90)%WALL_CYCLE+WALL_CYCLE)%WALL_CYCLE
  const flip=local>5000&&local<6000?Math.sin((local-5000)/1000*Math.PI)*90:0
  return {x:(column-(columns-1)/2)*(compact?85:84),y:(row-2)*76+Math.sin(time/3300+column*.35)*3,depth:0,width:compact?77:74,height:74,turn:flip+Math.sin(time/7000+column*.4)*2,tilt:0,opacity:row<5?1:0}
 }
 // A layered, filled oval cloud surrounds one stable foreground photograph.
 const fit=compact?.76:1
 if(index===0)return {x:0,y:-8*fit,depth:800,width:132*fit,height:184*fit,turn:-3,tilt:-2,opacity:1}
 const count=referenceCardCount(mode,compact),radial=Math.sqrt((index-.5)/(count-1))
 const angle=index*Math.PI*(3-Math.sqrt(5))+time/220000*Math.PI*2
 const depth=180*(1-radial)+Math.sin(angle)*60,perspective=980/(980-depth)
 const drift=Math.sin(time/6500+index)*4
 return {x:(Math.cos(angle)*radial*330+Math.sin(index*2.7)*12)*perspective*fit,y:(Math.sin(angle)*radial*215+drift)*perspective*fit,depth,width:(66+seed(index)*23)*perspective*fit,height:(88+seed(index+5)*30)*perspective*fit,turn:Math.sin(angle)*13,tilt:Math.sin(index*1.8)*6,opacity:.62+(1-radial)*.3}
}

const ease=(t:number)=>t<.5?4*t*t*t:1-(-2*t+2)**3/2
const mix=(a:ReferenceTile,b:ReferenceTile,t:number):ReferenceTile=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,depth:a.depth+(b.depth-a.depth)*t,width:a.width+(b.width-a.width)*t,height:a.height+(b.height-a.height)*t,turn:a.turn+(b.turn-a.turn)*t,tilt:a.tilt+(b.tilt-a.tilt)*t,opacity:a.opacity+(b.opacity-a.opacity)*t})
export function morphReference(from:ReferenceTile,to:ReferenceTile,progress:number,index:number):ReferenceTile{
 if(progress<=0)return from
 if(progress>=1)return to
 const angle=index*2.3999632297,radius=Math.sqrt(seed(index))*150
 const cluster:ReferenceTile={x:Math.cos(angle)*radius,y:Math.sin(angle)*radius*.55,depth:Math.cos(angle)*60,width:42,height:54,turn:Math.sin(angle)*35,tilt:Math.cos(angle)*12,opacity:Math.max(from.opacity,to.opacity)*.85}
 return progress<.4?mix(from,cluster,ease(progress/.4)):mix(cluster,to,ease((progress-.4)/.6))
}

export function referenceTransform(p:ReferenceTile){return `translate3d(${p.x}px,${p.y}px,0) rotateY(${p.turn}deg) rotateZ(${p.tilt}deg)`}
export function referenceCardTransform(p:ReferenceTile,base:{width:number;height:number}){return `${referenceTransform(p)} scale(${p.width/base.width},${p.height/base.height})`}
