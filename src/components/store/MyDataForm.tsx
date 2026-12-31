import {useRef,useState,type FormEvent} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {markets} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {phoneExample} from "@/lib/store/cod-checkout";
import {orderNumberExample,validateLookup,type LookupForm} from "@/lib/store/order-lookup";
import {askMyData,type MyData,type MyDataAnswer,type MyDataAsk} from "@/lib/store/my-data";
import {Notice} from "./PageParts";

/**
 * "Your data with us" on the privacy page (owner, 31 Dec 2026): the order number and the phone of an order, both required. A match
 * shows what the store holds as kinds and dates, each tick with the sentence she agreed to and a button that ends it, and one
 * button that asks for deletion (asked twice: it cannot be undone). A wrong number and a wrong phone get the same single sentence.
 * Nothing typed here is kept in the browser.
 */
type Ask=(market:MarketCode,form:LookupForm,what:MyDataAsk)=>Promise<MyDataAnswer>;
const day=(iso:string,market:MarketCode)=>{try{return new Intl.DateTimeFormat(markets[market].numberLocale,{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(iso));}catch{return iso.slice(0,10);}};
export function MyDataForm({market,ask=askMyData}:{market:MarketCode;ask?:Ask}){
 const shop=shopCopy(market),words=chromeCopy(market).consentBoxes;
 const [form,setForm]=useState<LookupForm>({orderNumber:"",phone:""}),[shown,setShown]=useState(false),[busy,setBusy]=useState(false);
 const [data,setData]=useState<MyData|null>(null),[said,setSaid]=useState<string|null>(null),[failure,setFailure]=useState<string|null>(null),[sure,setSure]=useState(false);
 const numberRef=useRef<HTMLInputElement>(null),phoneRef=useRef<HTMLInputElement>(null);
 const errors=shown?validateLookup(market,form):{};
 const run=async(what:MyDataAsk)=>{
  if(busy)return;
  setBusy(true);setFailure(null);setSure(false);
  const answer=await ask(market,form,what).catch(():MyDataAnswer=>({state:"unavailable"}));
  setBusy(false);
  if(answer.state!=="ok"){setFailure(answer.state==="limited"?shop.lookupLimited:answer.state==="not_found"?shop.lookupNotFound:shop.mineUnavailable);if(answer.state!=="unavailable")setData(null);return;}
  setData(answer.data);
  setSaid(what==="what"?null:what==="delete"?(answer.result==="waiting"?shop.mineWaiting:shop.mineDeleted):shop.mineStopped);
 };
 const submit=(e:FormEvent)=>{
  e.preventDefault();
  const found=validateLookup(market,form);
  setShown(true);
  if(found.orderNumber||found.phone){(found.orderNumber?numberRef:phoneRef).current?.focus();return;}
  void run("what");
 };
 const field="field mt-1.5 block min-h-12 w-full text-base";
 const problem=(f:keyof LookupForm)=>errors[f]&&<p id={"mine-"+f+"-error"} role="alert" className="mt-1 text-xs font-bold text-destructive">{errors[f]}</p>;
 const described=(f:keyof LookupForm,hint:string)=>errors[f]?{"aria-invalid":true as const,"aria-describedby":"mine-"+f+"-error "+hint}:{"aria-describedby":hint};
 return <section aria-labelledby="my-data-title" className="mt-8 rounded-card border border-border bg-surface p-4" data-my-data={data?"shown":busy?"loading":"idle"}>
  <h2 id="my-data-title" className="ym-h3">{shop.mineTitle}</h2>
  <p className="mt-1 text-sm leading-7 text-muted-foreground">{shop.mineIntro}</p>
  {!data&&<form noValidate onSubmit={submit} className="mt-3 space-y-4" aria-busy={busy} data-private>
   <div><label htmlFor="mine-number" className="block text-sm font-extrabold">{shop.orderNumberLabel}</label>
    <input ref={numberRef} id="mine-number" dir="ltr" className={field} name="order-number" inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next" required aria-required="true" maxLength={20}
     value={form.orderNumber} onChange={e=>setForm(f=>({...f,orderNumber:e.target.value}))} {...described("orderNumber","mine-number-hint")}/>
    <p id="mine-number-hint" className="mt-1 text-xs text-muted-foreground">{shop.lookupExample} <bdi dir="ltr">{orderNumberExample(market)}</bdi></p>{problem("orderNumber")}</div>
   <div><label htmlFor="mine-phone" className="block text-sm font-extrabold">{shop.lookupPhoneLabel}</label>
    <input ref={phoneRef} id="mine-phone" dir="ltr" className={field} name="tel" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="search" required aria-required="true" maxLength={24}
     value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} {...described("phone","mine-phone-hint")}/>
    <p id="mine-phone-hint" className="mt-1 text-xs text-muted-foreground">{shop.lookupExample} <bdi dir="ltr">{phoneExample(market)}</bdi></p>{problem("phone")}</div>
   {failure&&<Notice alert data-my-data-message="">{failure}</Notice>}
   <button type="submit" className="btn-outline w-full" disabled={busy} data-my-data-submit="">{busy?shop.mineLoading:shop.mineButton}</button>
  </form>}
  {data&&<div className="mt-3 space-y-4" aria-busy={busy} data-my-data-held="">
   {said&&<Notice data-my-data-said="">{said}</Notice>}
   {failure&&<Notice alert data-my-data-message="">{failure}</Notice>}
   <p className="ym-body text-foreground" data-my-data-details={data.details?"held":"none"}>{data.details?shop.mineDetails:shop.mineNoDetails}</p>
   <p className="text-sm text-muted-foreground" data-my-data-orders="">{shop.mineOrders(data.orders)}</p>
   <div><h3 className="text-sm font-extrabold">{shop.mineTicksTitle}</h3>
    {data.ticks.length===0?<p className="mt-1 text-sm leading-7 text-muted-foreground" data-my-data-no-ticks="">{shop.mineNoTicks}</p>
     :<ul className="mt-2 space-y-3">{data.ticks.map(t=><li key={t.kind} className="rounded-card border border-border p-3" data-my-data-tick={t.kind}>
      <p className="text-sm leading-7 text-foreground">{t.wording||words[t.kind]}</p>
      <p className="mt-1 text-xs text-muted-foreground">{shop.mineTickOn(day(t.givenAt,market))}</p>
      <button type="button" className="btn-outline mt-2" disabled={busy} onClick={()=>void run(t.kind==="offers"?"stop_offers":"stop_ads")} data-my-data-stop={t.kind}>{shop.mineStop}</button>
     </li>)}</ul>}
   </div>
   {(data.details||data.ticks.length>0)&&(sure
    ?<div className="rounded-card border border-border p-3" data-my-data-sure=""><p className="text-sm leading-7 text-foreground">{shop.mineDeleteAsk}</p>
      <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn-outline" disabled={busy} onClick={()=>void run("delete")} data-my-data-delete-yes="">{shop.mineDeleteYes}</button>
       <button type="button" className="btn-outline" disabled={busy} onClick={()=>setSure(false)} data-my-data-delete-no="">{shop.mineDeleteNo}</button></div></div>
    :<button type="button" className="btn-outline" disabled={busy} onClick={()=>setSure(true)} data-my-data-delete="">{shop.mineDelete}</button>)}
   <p role="status" className="sr-only">{busy?shop.mineLoading:""}</p>
  </div>}
 </section>;
}
