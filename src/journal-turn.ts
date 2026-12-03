export function journalTurnProgress(startX:number,currentX:number,width:number,direction:1|-1,single:boolean){
 const distance=(startX-currentX)*direction
 return Math.max(0,Math.min(1,distance/Math.max(1,width*(single?.75:.5))))
}
export function journalTurnFaces(base:number,step:number,direction:1|-1){
 return direction===1?{front:base+step-1,back:base+step,underLeft:step===1?base+1:base,underRight:base+step+(step===2?1:0)}
  :{front:base,back:base-1,underLeft:base-step,underRight:base+1}
}
export function journalStackIndices(total:number,base:number,step:number,side:'left'|'right'){
 // Use real nearby pages on the exposed edges, including a short book's first spread.
 const indices:number[]=[]
 for(let depth=1;depth<=4;depth++){
  const preferred=side==='left'?base-depth:base+step-1+depth
  const index=preferred>=0&&preferred<total?preferred:(side==='left'?depth-1:total-depth)
  if(index>=0&&index<total&&!indices.includes(index))indices.push(index)
 }
 return indices
}
