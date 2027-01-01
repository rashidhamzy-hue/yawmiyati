import {useEffect,useState} from "react";
/**
 * A part of the page that arrives late is put in only while its place is still under the screen (1 Jan 2027): on a slow line a shopper had already
 * scrolled there, and the shelf she was reading jumped down by half a screen. `next` is the id of what stands right after it. Seen once, it stays.
 */
export function useArriveBelow(ready:boolean,next:string):boolean{
 const [shown,setShown]=useState(false);
 useEffect(()=>{
  if(!ready||shown)return;
  const look=()=>{const at=document.getElementById(next)?.getBoundingClientRect();
   // Nothing to measure (no such part, or a page without a layout): nothing can jump.
   if(!at||!document.documentElement.scrollHeight||at.top>window.innerHeight)setShown(true);};
  look();window.addEventListener("scroll",look,{passive:true});return()=>window.removeEventListener("scroll",look);
 },[ready,shown,next]);
 return ready&&shown;
}
