export type MemorySlot={x:number;y:number;width:number;height:number;tilt:number}
const desktop=[
 [0,0,2,2],[2,0,1,1],[4,0,3,2],[7,1,1,1],
 [0,2,1,1],[1,2,3,3],[4,2,1,1],[5,2,2,2],
 [7,2,1,1],[0,3,1,1],[4,3,1,2],[7,3,1,2],
 [0,5,2,1],[2,5,2,1],[5,4,2,2],[7,5,1,1],
]
const phone=[
 [0,0,2,2],[2,0,2,1],[2,1,1,1],[3,1,1,1],
 [0,2,1,1],[1,2,2,2],[3,2,1,2],[0,3,1,1],
 [0,4,2,2],[2,4,2,2],
]
export function collageSlot(index:number,compact=false):MemorySlot{
 const slots=compact?phone:desktop,[col,row,w,h]=slots[index%slots.length]
 const unitX=compact?126:100,unitY=compact?94:88,columns=compact?4:8
 return {x:(col+w/2-columns/2)*unitX,y:(row+h/2-3)*unitY,width:w*unitX-12,height:h*unitY-12,tilt:0}
}
const fraction=(value:number)=>value-Math.floor(value)
export function journeyPosition(index:number,phase:number,compact=false){
 const t=fraction(index*.61803398875+phase)
 const seed=fraction(Math.sin((index+1)*127.1)*43758.5453)
 const seedY=fraction(Math.sin((index+1)*311.7)*96431.324)
 return {x:(seed-.5)*(compact?570:1050)+Math.sin(t*Math.PI*2+index)*14,y:(seedY-.5)*650,z:-1100+t*1450,turn:(seed-.5)*14,tilt:(seedY-.5)*7,opacity:Math.min(1,t/.07,(1-t)/.1),width:125+seed*60,height:105+seedY*65}
}
