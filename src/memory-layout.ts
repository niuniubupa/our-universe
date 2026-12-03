export type MemorySlot={x:number;y:number;width:number;height:number;tilt:number}
// Measured photo rectangles from the supplied 431 x 359 reference, not a grid.
// [left, top, width, height]; decorative icons and the cropped corner avatar omitted.
const referenceTiles=[
 [108,66,42,42],[157,66,42,43],[254,64,89,89],
 [59,112,42,41],[110,115,87,86],[206,115,39,39],[349,115,37,38],
 [59,159,42,41],[207,160,38,40],[254,160,87,88],[349,160,38,39],
 [104,210,43,43],[153,209,94,93],[254,259,59,58],[202,305,45,45],
]
export const COLLAGE_COUNT=referenceTiles.length
export const JOURNEY_DURATION=15000
export function collageSlot(index:number,compact=false):MemorySlot{
 const [left,top,width,height]=referenceTiles[index%referenceTiles.length]
 const scale=compact?1.71:1.95
 return {x:(left+width/2-223)*scale,y:(top+height/2-207)*scale,width:width*scale,height:height*scale,tilt:0}
}
const fraction=(value:number)=>value-Math.floor(value)
export function journeyPosition(index:number,phase:number,compact=false){
 const t=fraction(index*.61803398875+phase)
 const seed=fraction(Math.sin((index+1)*127.1)*43758.5453)
 const seedY=fraction(Math.sin((index+1)*311.7)*96431.324)
 return {x:(seed-.5)*(compact?620:1120),y:(seedY-.5)*720,z:-2200+t*3100,turn:(seed-.5)*6,tilt:(seedY-.5)*4,opacity:Math.min(1,t/.045,(1-t)/.045),width:110+seed*65,height:90+seedY*75}
}
