import {useState} from "react";
import {Star} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {RATING_WORDS,ratedHere,sendRating} from "@/lib/store/order-rating";
import {Notice} from "./PageParts";

/** Asked once, on the page of a delivered order: one to five, and one sentence if she likes (one-step-order.ts). */
export default function OrderRating({market,orderNumber,eventId}:{market:MarketCode;orderNumber:string;eventId:string}){
 const copy=shopCopy(market);
 const [stars,setStars]=useState(0),[words,setWords]=useState(""),[state,setState]=useState<"open"|"sending"|"done"|"failed"|"choose">(()=>ratedHere(orderNumber)?"done":"open");
 if(state==="done")return <Notice className="mt-5" data-order-rating="done"><span role="status">{copy.rateThanks}</span></Notice>;
 const send=async()=>{
  if(!stars){setState("choose");return;}
  setState("sending");
  const answer=await sendRating({market,order_number:orderNumber,event_id:eventId,stars,words});
  setState(answer==="failed"?"failed":"done");
 };
 return <form noValidate onSubmit={e=>{e.preventDefault();if(state!=="sending")void send();}} className="mt-5 space-y-4 rounded-card border border-border bg-surface p-4" data-order-rating="" data-private="">
  <h2 className="text-sm font-extrabold">{copy.rateTitle}</h2>
  <fieldset className="min-w-0"><legend className="sr-only">{copy.rateLabel}</legend>
   <div className="flex gap-1">{[1,2,3,4,5].map(n=><label key={n} className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-card focus-within:ring-2 focus-within:ring-ring">
    <input type="radio" name="stars" value={n} checked={stars===n} onChange={()=>{setStars(n);setState("open");}} className="sr-only" aria-label={copy.rateOf(n)}/>
    <Star className={"h-7 w-7 "+(n<=stars?"text-primary":"text-muted-foreground")} fill={n<=stars?"currentColor":"none"} strokeWidth={1.6} aria-hidden="true"/></label>)}</div>
   <p className="mt-1 text-xs text-muted-foreground" aria-hidden="true">{"1 = "+copy.rateWorst+" · 5 = "+copy.rateBest}</p>
  </fieldset>
  <div><label htmlFor="rate-words" className="block text-sm font-semibold">{copy.rateWords}</label>
   <input id="rate-words" className="field mt-1.5 block min-h-12 w-full text-base" autoComplete="off" enterKeyHint="send" maxLength={RATING_WORDS} value={words} onChange={e=>setWords(e.target.value)}/></div>
  {(state==="choose"||state==="failed")&&<p role="alert" className="text-xs font-bold text-destructive">{state==="choose"?copy.rateChoose:copy.rateFailed}</p>}
  <button type="submit" disabled={state==="sending"} aria-busy={state==="sending"} className="btn-primary w-full disabled:opacity-60">{state==="sending"?copy.rateSending:copy.rateSend}</button>
 </form>;
}
