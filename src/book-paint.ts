// Keep the rendered destination over the live page until its replacement images
// have decoded and the browser has had two frames to paint them.
export function waitForBookPaint(element:HTMLElement,expected:number,done:()=>void,timeout=1000){
 let cancelled=false,frame=0,timer:ReturnType<typeof setTimeout>|undefined
 const started=performance.now()
 function finish(){frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{if(!cancelled)done()})})}
 function check(){
  if(cancelled)return
  const images=Array.from(element.querySelectorAll<HTMLImageElement>(':scope > .journal-panel .journal-photo-collage img'))
  if(images.length>=expected&&images.every(image=>image.complete&&image.naturalWidth>0)){
   void Promise.all(images.map(image=>image.decode().catch(()=>{}))).then(()=>{if(!cancelled)finish()})
  }else if(performance.now()-started>=timeout)finish()
  else timer=setTimeout(check,25)
 }
 check()
 return()=>{cancelled=true;clearTimeout(timer);cancelAnimationFrame(frame)}
}
