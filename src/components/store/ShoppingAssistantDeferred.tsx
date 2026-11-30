import {lazy,Suspense,useEffect,useRef,useState,type ComponentProps} from "react";
import type {ShoppingAssistant as Eager} from "./ShoppingAssistant";
import {ASSISTANT_EVENT,openAssistant} from "@/lib/store/assistant-open";

const Loaded=lazy(()=>import("./ShoppingAssistant").then(m=>({default:m.ShoppingAssistant})));
/**
 * The shopping assistant is not needed for the first paint: its code is fetched once the browser is idle,
 * so the hero picture and the first products never wait for it. A tap on «اسألي» (tab bar, product page) before that
 * loads it at once and is replayed when it is ready, so the first tap always opens it.
 */
export function ShoppingAssistant(props:ComponentProps<typeof Eager>){
 const [ready,setReady]=useState(false);
 const early=useRef<string|null>(null);
 useEffect(()=>{
  if(ready)return;
  const onEarly=(e:Event)=>{early.current=String((e as CustomEvent<{question?:string}>).detail?.question??"");setReady(true);};
  window.addEventListener(ASSISTANT_EVENT,onEarly);
  const idle=(window as unknown as {requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number}).requestIdleCallback;
  const t=idle?null:window.setTimeout(()=>setReady(true),1500);
  if(idle)idle(()=>setReady(true),{timeout:4000});
  return()=>{window.removeEventListener(ASSISTANT_EVENT,onEarly);if(t!==null)window.clearTimeout(t);};
 },[ready]);
 return ready?<Suspense fallback={null}><Loaded {...props}/><Replay question={early}/></Suspense>:null;
}
/** Mounted together with the loaded assistant: passes on the tap that arrived before it. */
function Replay({question}:{question:{current:string|null}}){
 useEffect(()=>{if(question.current===null)return;const q=question.current;question.current=null;const t=window.setTimeout(()=>openAssistant(q),0);return()=>window.clearTimeout(t);},[question]);
 return null;
}
