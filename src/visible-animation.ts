export function frameClock(interval=0){
 let last:number|undefined
 return {reset(){last=undefined},advance(stamp:number){
  if(last===undefined){last=stamp;return 0}
  const elapsed=stamp-last
  if(elapsed+.5<interval)return null
  last=stamp;return Math.min(64,Math.max(0,elapsed))
 }}
}
// No frame loop while the display is below the fold or the tab is hidden.
export function visibleAnimation(element:HTMLElement,interval:number,paint:(delta:number)=>void,paused=false){
 const clock=frameClock(interval)
 let frame=0,disposed=false,onscreen=true
 const run=(stamp:number)=>{frame=0;if(disposed||paused||document.hidden||!onscreen)return;const delta=clock.advance(stamp);if(delta!==null)paint(delta);frame=requestAnimationFrame(run)}
 const refresh=()=>{cancelAnimationFrame(frame);frame=0;clock.reset();if(!disposed&&!paused&&!document.hidden&&onscreen)frame=requestAnimationFrame(run)}
 const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(entries=>{const visible=entries.some(entry=>entry.isIntersecting);if(visible!==onscreen){onscreen=visible;refresh()}},{threshold:0})
 observer?.observe(element);document.addEventListener('visibilitychange',refresh)
 paint(0);refresh()
 return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('visibilitychange',refresh)}
}
