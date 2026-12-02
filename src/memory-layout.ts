export type MemorySlot={x:number;y:number;width:number;height:number;tilt:number}
// Two rounded lobes, an open notch and a narrowing point, built from whole prints.
const heartTiles=[
 [1,0,3,3],[6,0,3,3],
 [0,1,1,1],[0,2,1,1],[4,1,1,1],[4,2,1,1],
 [5,1,1,1],[5,2,1,1],[9,1,1,1],[9,2,1,1],
 [1,3,1,1],[8,3,1,1],
 [2,3,2,2],[4,3,2,2],[6,3,2,2],
 [3,5,1,1],[6,5,1,1],[4,5,2,2],
]
export const COLLAGE_COUNT=heartTiles.length
export const JOURNEY_DURATION=15000
export function collageSlot(index:number,compact=false):MemorySlot{
 const [col,row,w,h]=heartTiles[index%heartTiles.length]
 const unitX=compact?50:70,unitY=78,gap=compact?5:7
 return {x:(col+w/2-5)*unitX,y:(row+h/2-3.5)*unitY,width:w*unitX-gap,height:h*unitY-gap,tilt:0}
}
const fraction=(value:number)=>value-Math.floor(value)
export function journeyPosition(index:number,phase:number,compact=false){
 const t=fraction(index*.61803398875+phase)
 const seed=fraction(Math.sin((index+1)*127.1)*43758.5453)
 const seedY=fraction(Math.sin((index+1)*311.7)*96431.324)
 return {x:(seed-.5)*(compact?620:1120),y:(seedY-.5)*720,z:-2200+t*3100,turn:(seed-.5)*6,tilt:(seedY-.5)*4,opacity:Math.min(1,t/.045,(1-t)/.045),width:110+seed*65,height:90+seedY*75}
}
