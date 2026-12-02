export type DecorPerson='boy'|'girl'
export type DecorGift='roses'|'cat'|'dog'|'letter'
export type DecorRect={x:number;y:number;width:number;height:number}
export type DecorInteraction={item:DecorGift;sender:DecorPerson;receiver:DecorPerson;stage:'show'|'travel'|'receive';from:DecorRect;to:DecorRect;sequence:number}
export function oppositePerson(person:DecorPerson):DecorPerson{return person==='boy'?'girl':'boy'}
export function touchingDecor(a:DecorRect,b:DecorRect){
 const gapX=Math.max(0,a.x-b.x-b.width,b.x-a.x-a.width)
 const gapY=Math.max(0,a.y-b.y-b.height,b.y-a.y-a.height)
 return a.width>0 && a.height>0 && b.width>0 && b.height>0 && Math.hypot(gapX,gapY)<=12
}
export function giftPose(item:DecorGift,person:DecorPerson){return (item==='roses'?0:item==='cat'?2:item==='dog'?4:6)+(person==='girl'?1:0)}
export function giftStage(elapsed:number,item:DecorGift):DecorInteraction['stage']|'done'{
 const travel=item==='cat'||item==='dog'?2400:1800
 return elapsed<2200?'show':elapsed<2200+travel?'travel':elapsed<4600+travel?'receive':'done'
}
