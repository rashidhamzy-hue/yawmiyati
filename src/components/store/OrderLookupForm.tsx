import {useRef,useState,type FormEvent} from "react";
import {Search} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {phoneExample} from "@/lib/store/cod-checkout";
import {lookupOrder,orderNumberExample,validateLookup,type LookupAnswer,type LookupForm} from "@/lib/store/order-lookup";
import type {PublicStatus} from "@/lib/store/order-status";
import {OrderStatusTimeline} from "./OrderStatusTimeline";
import {Notice} from "./PageParts";

/**
 * "Follow your order" on any device (owner, 26 Dec 2026): the order number and the phone the order was placed with,
 * both required. A match shows the same timeline the device that placed the order sees. A wrong number and a wrong
 * phone get the same single sentence; too many tries and a look-up that cannot be reached each get their own.
 * Nothing typed here is kept in the browser.
 */
type State={kind:"idle"}|{kind:"loading"}|LookupAnswer;
export function OrderLookupForm({market,initialNumber="",onStatus,lookup=lookupOrder}:{market:MarketCode;initialNumber?:string;/** The status that was found, or null once she looks for another order: the page's picture follows it. */onStatus?:(status:PublicStatus|null)=>void;lookup?:(market:MarketCode,form:LookupForm)=>Promise<LookupAnswer>}){
 const shop=shopCopy(market);
 const [form,setForm]=useState<LookupForm>({orderNumber:initialNumber,phone:""}),[shown,setShown]=useState(false),[state,setState]=useState<State>({kind:"idle"});
 const numberRef=useRef<HTMLInputElement>(null),phoneRef=useRef<HTMLInputElement>(null);
 const errors=shown?validateLookup(market,form):{},busy="kind" in state&&state.kind==="loading";
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(busy)return;
  const found=validateLookup(market,form);
  setShown(true);
  if(found.orderNumber||found.phone){setState({kind:"idle"});(found.orderNumber?numberRef:phoneRef).current?.focus();return;}
  setState({kind:"loading"});
  const answer=await lookup(market,form).catch(():LookupAnswer=>({state:"unavailable"}));
  setState(answer);if(answer.state==="found")onStatus?.(answer.order.status);
 };
 const again=()=>{setForm({orderNumber:"",phone:""});setShown(false);setState({kind:"idle"});onStatus?.(null);};
 if("state" in state&&state.state==="found")return <section aria-labelledby="order-lookup-title" data-order-lookup="found">
  <h2 id="order-lookup-title" className="sr-only">{shop.lookupTitle}</h2>
  <OrderStatusTimeline market={market} order={state.order}/>
  <button type="button" className="btn-outline mt-4" onClick={again} data-lookup-again="">{shop.lookupAgain}</button>
 </section>;
 const failure="state" in state?(state.state==="limited"?shop.lookupLimited:state.state==="unavailable"?shop.lookupUnavailable:shop.lookupNotFound):null;
 const field="field mt-1.5 block min-h-12 w-full text-base";
 const problem=(f:keyof LookupForm)=>errors[f]&&<p id={"lookup-"+f+"-error"} role="alert" className="mt-1 text-xs font-bold text-destructive">{errors[f]}</p>;
 const described=(f:keyof LookupForm,hint:string)=>errors[f]?{"aria-invalid":true as const,"aria-describedby":"lookup-"+f+"-error "+hint}:{"aria-describedby":hint};
 return <section aria-labelledby="order-lookup-title" className="mt-5 rounded-card border border-border bg-surface p-4" data-order-lookup={"state" in state?state.state:state.kind}>
  <h2 id="order-lookup-title" className="ym-h3">{shop.lookupTitle}</h2>
  <p className="mt-1 text-sm leading-7 text-muted-foreground">{shop.lookupIntro}</p>
  <form noValidate onSubmit={submit} className="mt-3 space-y-4" aria-busy={busy} data-private>
   <div><label htmlFor="lookup-number" className="block text-sm font-extrabold">{shop.orderNumberLabel}</label>
    <input ref={numberRef} id="lookup-number" dir="ltr" className={field} name="order-number" inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next" required aria-required="true" maxLength={20}
     value={form.orderNumber} onChange={e=>setForm(f=>({...f,orderNumber:e.target.value}))} {...described("orderNumber","lookup-number-hint")}/>
    <p id="lookup-number-hint" className="mt-1 text-xs text-muted-foreground">{shop.lookupExample} <bdi dir="ltr">{orderNumberExample(market)}</bdi></p>{problem("orderNumber")}</div>
   <div><label htmlFor="lookup-phone" className="block text-sm font-extrabold">{shop.lookupPhoneLabel}</label>
    <input ref={phoneRef} id="lookup-phone" dir="ltr" className={field} name="tel" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="search" required aria-required="true" maxLength={24}
     value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} {...described("phone","lookup-phone-hint")}/>
    <p id="lookup-phone-hint" className="mt-1 text-xs text-muted-foreground">{shop.lookupExample} <bdi dir="ltr">{phoneExample(market)}</bdi></p>{problem("phone")}</div>
   {/* Above the button: under it the sentence would sit behind the phone's tab bar. */}
   {failure&&<Notice alert data-lookup-message="">{failure}</Notice>}
   <button type="submit" className="btn-primary w-full" disabled={busy} data-lookup-submit=""><Search className="h-4 w-4" aria-hidden="true"/>{busy?shop.lookupLoading:shop.lookupButton}</button>
   <p role="status" className="sr-only">{busy?shop.lookupLoading:""}</p>
  </form>
 </section>;
}
