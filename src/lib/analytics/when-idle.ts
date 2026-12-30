/**
 * Measuring waits for the page: first paint and interactivity come first. What waits here leaves in order once the page has
 * loaded and the browser is idle, or at once when the page is being left. Used by the ad channels and Google Analytics.
 */
const waiting:(()=>void)[]=[];
let ready=false,armed=false;
function release(){ready=true;for(const run of waiting.splice(0))try{run();}catch{/* one event never stops the next */}}
function arm(){
 if(armed)return;armed=true;
 const idle=()=>{
  const w=window as unknown as {requestIdleCallback?:(cb:()=>void,o:{timeout:number})=>number};
  // iPhone web views (every in-app browser on iOS) have no requestIdleCallback: a task after load does the same job.
  if(typeof w.requestIdleCallback==="function")w.requestIdleCallback(release,{timeout:2000});else window.setTimeout(release,1);
 };
 if(document.readyState==="complete")idle();else window.addEventListener("load",idle,{once:true});
 // Leaving before that (an in-app browser closed, a tap on another link): send what waits now.
 window.addEventListener("pagehide",release);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")release();});
}
export function whenIdle(run:()=>void):void{
 if(typeof window==="undefined")return;
 if(ready&&!waiting.length)return run();
 waiting.push(run);arm();
}
/** The visitor refused: what waits is forgotten, not sent. */
export function dropIdle(){waiting.length=0;}
/** For tests: forget that the page was already idle. */
export function resetIdle(){ready=false;armed=false;waiting.length=0;}
