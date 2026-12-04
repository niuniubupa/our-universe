export function journalTurnProgress(startX:number,currentX:number,width:number,direction:1|-1,single:boolean){
 const distance=(startX-currentX)*direction
 return Math.max(0,Math.min(1,distance/Math.max(1,width*(single?.75:.5))))
}
export function mobileJournalSwipe(startX:number,startY:number,endX:number,endY:number,width:number):1|-1|null{
 const dx=endX-startX,dy=endY-startY,threshold=Math.max(28,Math.min(52,width*.12))
 if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.25)return null
 return dx<0?1:-1
}
export function mobileBookTurnProgress(startX:number,currentX:number,width:number,direction:1|-1){
 return journalTurnProgress(startX,2*startX-currentX,width,direction,true)
}
export function mobileBookRelease(startX:number,startY:number,endX:number,endY:number,width:number,direction:1|-1){
 return mobileJournalSwipe(startX,startY,endX,endY,width)===-direction
}
export function mobileBookShouldCommit(progress:number,cancel=false){
 // Touchend coordinates can reset to zero on some mobile browsers. Commit
 // from the last actual move instead, including when the finger moved back.
 return !cancel&&Number.isFinite(progress)&&progress>=.12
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
