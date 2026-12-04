export type BookTouchInput={clientX:number;clientY:number;pointerId:number;isPrimary:boolean;button:number;target:EventTarget;currentTarget:HTMLDivElement;preventDefault:()=>void;touch?:boolean}
export function bindBookTouch(element:HTMLDivElement,handlers:{start:(input:BookTouchInput)=>void;move:(input:BookTouchInput)=>void;end:(input:BookTouchInput,cancel:boolean)=>void}){
 let tracked:number|undefined
 const input=(event:TouchEvent,touch:Touch):BookTouchInput=>({clientX:touch.clientX,clientY:touch.clientY,pointerId:touch.identifier,isPrimary:true,button:0,target:event.target!,currentTarget:element,touch:true,preventDefault:()=>{if(event.cancelable)event.preventDefault()}})
 const find=(event:TouchEvent)=>[...Array.from(event.changedTouches),...Array.from(event.touches)].find(touch=>touch.identifier===tracked)
 const cancel=(event:TouchEvent)=>{const touch=find(event);if(touch)handlers.end(input(event,touch),true);tracked=undefined}
 const start=(event:TouchEvent)=>{if(event.touches.length!==1){cancel(event);return}tracked=event.touches[0].identifier;handlers.start(input(event,event.touches[0]))}
 const move=(event:TouchEvent)=>{if(tracked===undefined)return;if(event.touches.length!==1){cancel(event);return}const touch=find(event);if(touch)handlers.move(input(event,touch))}
 const end=(event:TouchEvent)=>{if(tracked===undefined)return;const touch=Array.from(event.changedTouches).find(t=>t.identifier===tracked);if(touch){handlers.end(input(event,touch),event.type==='touchcancel');tracked=undefined}}
 element.addEventListener('touchstart',start,{passive:true,capture:true});element.addEventListener('touchmove',move,{passive:false,capture:true});element.addEventListener('touchend',end,{capture:true});element.addEventListener('touchcancel',end,{capture:true})
 return()=>{tracked=undefined;element.removeEventListener('touchstart',start,true);element.removeEventListener('touchmove',move,true);element.removeEventListener('touchend',end,true);element.removeEventListener('touchcancel',end,true)}
}
