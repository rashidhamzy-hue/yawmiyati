import {useEffect,useState} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {stopMessages,stopTokenOf,type StopAnswer} from "@/lib/store/my-data";
import {Notice} from "./PageParts";

/**
 * The stop link of a message to a customer (owner, 31 Dec 2026; docs/handoff/CUSTOMER-MESSAGES.md): `?stop=<token>` on the privacy page.
 * Opening the link changes nothing (a mail or chat app may open links by itself): one button stops the messages. Without a token in the
 * address this shows nothing, also in the server's page.
 */
export function StopMessages({market,stop=stopMessages}:{market:MarketCode;stop?:(token:string)=>Promise<StopAnswer>}){
 const shop=shopCopy(market);
 const [token,setToken]=useState<string|null>(null),[busy,setBusy]=useState(false),[answer,setAnswer]=useState<StopAnswer|null>(null);
 useEffect(()=>{setToken(stopTokenOf(window.location.search));},[]);
 if(!token)return null;
 const run=async()=>{if(busy)return;setBusy(true);const a=await stop(token).catch(():StopAnswer=>"unavailable");setBusy(false);setAnswer(a);};
 return <section aria-labelledby="stop-messages-title" className="mt-8 rounded-card border border-border bg-surface p-4" data-stop-messages={answer??"idle"}>
  <h2 id="stop-messages-title" className="text-lg font-extrabold">{shop.stopTitle}</h2>
  {answer==="stopped"?<Notice className="mt-3" data-stop-said="">{shop.stopDone}</Notice>:<>
   <p className="mt-2 text-sm leading-7 text-muted-foreground">{shop.stopText}</p>
   {answer&&<Notice alert className="mt-3" data-stop-said="">{answer==="unknown"?shop.stopUnknown:shop.mineUnavailable}</Notice>}
   <button type="button" className="btn-outline mt-3 w-full" disabled={busy} onClick={()=>void run()} data-stop-button="">{shop.stopButton}</button>
  </>}
 </section>;
}
