export type DecorPoint={x:number;y:number}
export function decorSide(name:string,index:number):'left'|'right'{return name==='boy'?'left':name==='girl'?'right':index%2===0?'left':'right'}
export function initialDecorPoints(width:number,height:number,items:Array<{index:number;width:number;height:number;side?:'left'|'right'}>,random=Math.random){
 const result=new Map<number,DecorPoint>()
 for(const side of [0,1]){
  const column=items.filter(item=>(item.side?item.side===(side===0?'left':'right'):item.index%2===side) && item.width>0 && item.height>0)
  const total=column.reduce((sum,item)=>sum+item.height,0)
  const gap=Math.max(0,(height-total)/(column.length+1))
  let y=gap
  for(const item of column){const point=nextDecorPoint(width,height,item.width,item.height,side===0?'left':'right',random);point.y=Math.max(0,Math.min(height-item.height,y+(random()-.5)*gap*.3));result.set(item.index,point);y+=item.height+gap}
 }
 return result
}
export function nextDecorPoint(width:number,height:number,itemWidth:number,itemHeight:number,side:'left'|'right',random= Math.random,previous?:DecorPoint):DecorPoint{
 const maxX=Math.max(0,width-itemWidth),maxY=Math.max(0,height-itemHeight)
 const lane=Math.min(maxX,Math.max(12,Math.min(90,width*.065)))
 const x=side==='left'?random()*lane:maxX-random()*lane
 const low=previous?Math.max(0,previous.y-160):0,high=previous?Math.min(maxY,previous.y+160):maxY
 return {x:Math.max(0,Math.min(maxX,x)),y:Math.max(0,Math.min(maxY,low+random()*Math.max(0,high-low)))}
}
export function theatreFrame(elapsedSeconds:number){
 // A little pause before the story repeats, rather than constant patting.
 const t=((elapsedSeconds%38)+38)%38
 if(t<2)return 0
 if(t<2.7)return 2
 if(t<8)return 2
 if(t<10)return 3
 if(t<15)return 4
 if(t<18)return 5
 if(t<22)return 6
 return 7
}

// Keep delivered decorations in the receiving lane, with space around both people.
export function separatedDecorPoint(width:number,height:number,item:{x:number;y:number;width:number;height:number},side:'left'|'right',people:Array<{x:number;y:number;width:number;height:number}>):DecorPoint{
 const maxX=Math.max(0,width-item.width),maxY=Math.max(0,height-item.height)
 const x=side==='left'?Math.min(16,maxX):Math.max(0,maxX-16)
 const gap=(p:DecorPoint)=>Math.min(...people.map(person=>Math.hypot(Math.max(0,person.x-p.x-item.width,p.x-person.x-person.width),Math.max(0,person.y-p.y-item.height,p.y-person.y-person.height))))
 const candidates=Array.from({length:41},(_,i)=>({x,y:maxY*i/40}))
 const clear=candidates.filter(p=>gap(p)>=90)
 if(clear.length)return clear.sort((a,b)=>Math.hypot(a.x-item.x,a.y-item.y)-Math.hypot(b.x-item.x,b.y-item.y))[0]
 return candidates.sort((a,b)=>gap(b)-gap(a))[0]
}
