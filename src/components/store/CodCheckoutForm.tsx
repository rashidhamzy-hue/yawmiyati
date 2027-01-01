import {priceWords} from "@/lib/store/price-copy";
import {useEffect,useRef,useState,type FocusEvent,type ReactNode} from "react";
import {Lock,ShieldCheck} from "lucide-react";
import {FACT_ICON} from "./PageParts";
import {marketExperience} from "@/lib/store/market-experience";
import type {MarketCode} from "@/lib/store/markets";
import {dialCode,phoneExample,secondPhoneBad,validateCod,withSecondPhone,type CodErrors,type CodField,type CodForm} from "@/lib/store/cod-checkout";
import {track} from "@/lib/analytics/analytics";
import {keepTyped,typedBefore} from "@/lib/store/typed-form";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import type {ConsentSent} from "@/lib/store/order-client";
import {CONSENT_KINDS,CONSENT_VERSION,consentShown,type ConsentKind} from "../../../supabase/functions/_shared/customer/consent-words";

const empty:CodForm={name:"",phone:"",city:"",address:"",notes:""};

/**
 * One-page cash-on-delivery form: four required fields, country mobile validation and
 * clear Arabic errors. Values live in this page, and with `keep` in this tab for two hours at most (typed-form.ts), so a call in the
 * middle loses nothing. They are sent once, when she confirms the order and order submission is switched on for the market.
 */
export function CodCheckoutForm({market,onValidityChange,onChange,onConsent,serverErrors,basket,region,reveal=0,oneStep,keep=false}:{market:MarketCode;
 /** The real order forms only: the two consent boxes under the fields, both empty at the start, in the stores that show them. */
 onConsent?:(consent:ConsentSent)=>void;
 /** The real order form: what she typed comes back after a call, in this tab only. Never the preview's form. */
 keep?:boolean;onValidityChange?:(valid:boolean)=>void;
 /** The region choice (a fixed list the order page owns): drawn between the mobile number and the city, where an address is read. */
 region?:ReactNode;
 /** Raised by the order page when she presses "send" with something missing: every error is named and the first one gets the focus. */
 reveal?:number;
 /** The order page keeps the typed values in memory to send them once, on "confirm order". */
 onChange?:(form:CodForm)=>void;
 /** A field the server asked her to fix (shown until she edits that field). */
 serverErrors?:CodErrors;
 /** The form on the product page (one-step-order.ts): a second, optional number instead of the note; the page around it has
  *  already said how she pays and which country it is, so those boxes are left out. `viewed` is what the order page's own
  *  opening event carries: here the first touch of the form is that moment, and it is sent once with "checkout_started". */
 oneStep?:{viewed:Record<string,string|number|boolean|string[]>};
 /** What is being ordered (product slugs, value, pieces), sent with "checkout_started" so ads can be measured by product. */
 basket?:{market:MarketCode;slugs:string[];value_minor:string;quantity:number}}){
 const copy=chromeCopy(market);
 const [form,setForm]=useState<CodForm>(empty);
 const [touched,setTouched]=useState<Partial<Record<CodField,boolean>>>({});
 const started=useRef(false),reported=useRef(new Set<string>());
 const [second,setSecond]=useState(""),[secondTouched,setSecondTouched]=useState(false),secondError=!!oneStep&&secondPhoneBad(market,second);
 // Never read back from the tab's storage: after a reload both boxes are empty again, and only a tick she sets herself counts.
 const [ticks,setTicks]=useState<Record<ConsentKind,boolean>>({offers:false,ads:false});
 const tick=(k:ConsentKind,on:boolean)=>{const next={...ticks,[k]:on};setTicks(next);onConsent?.({version:CONSENT_VERSION,...next});};
 const errors:CodErrors=validateCod(market,form);
 const show=(f:CodField)=>touched[f]&&errors[f]?errors[f]:serverErrors?.[f];
 const start=()=>{
  if(started.current)return;started.current=true;
  if(oneStep)track("checkout_viewed",oneStep.viewed);
  track("checkout_started",basket??{});
 };
 const tell=(f:CodForm,other:string)=>{onChange?.(oneStep?withSecondPhone(market,f,other):f);onValidityChange?.(Object.keys(validateCod(market,f)).length===0&&!(oneStep&&secondPhoneBad(market,other)));};
 const update=(f:CodField,v:string)=>{start();const next={...form,[f]:v};setForm(next);tell(next,second);if(keep)keepTyped(market,next,second);};
 const updateSecond=(v:string)=>{start();setSecond(v);tell(form,v);if(keep)keepTyped(market,form,v);};
 // The page was thrown away in the middle: her words are back as she left them, silently (no error is named, nothing is measured).
 useEffect(()=>{const old=keep?typedBefore(market):null;if(!old)return;const other=oneStep?old.second:"";setForm(old.form);setSecond(other);tell(old.form,other);},[market]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(!reveal)return;
  setTouched({name:true,phone:true,city:true,address:true,notes:true});setSecondTouched(true);
  const first=(["name","phone","city","address","notes"] as const).find(f=>validateCod(market,form)[f]);
  if(first)document.getElementById("cod-"+first)?.focus();else if(secondError)document.getElementById("cod-phone2")?.focus();
 },[reveal]); // eslint-disable-line react-hooks/exhaustive-deps
 // On the product page a field's error is counted once, however often she leaves the field with it.
 const fieldError=(f:string)=>{if(oneStep&&reported.current.has(f))return;reported.current.add(f);track("checkout_field_error",{field:f});};
 const blur=(f:CodField)=>{setTouched(t=>({...t,[f]:true}));if(validateCod(market,form)[f])fieldError(f);};
 const field="field mt-1.5 block min-h-12 w-full text-base";
 const err=(f:CodField)=>show(f)&&<p id={"cod-"+f+"-error"} role="alert" className="mt-1 text-xs font-bold text-destructive">{show(f)}</p>;
 const described=(f:CodField)=>show(f)?{"aria-invalid":true,"aria-describedby":"cod-"+f+"-error"}:{};
 return <form noValidate onSubmit={e=>e.preventDefault()} aria-labelledby="cod-form-title" className="space-y-4" data-private {...(oneStep?{onFocusCapture:(e:FocusEvent<HTMLFormElement>)=>{if(e.target.matches("input,select,textarea"))start();}}:{})}>
  <h2 id="cod-form-title" className="ym-h3" {...(oneStep?{tabIndex:-1}:{})}>{copy.formTitle}</h2>
  {oneStep&&<p className="text-xs leading-6 text-muted-foreground" data-form-facts="">{priceWords.payLater}{customerServiceCopy[market].orderNote&&<span className="block font-bold text-foreground" data-order-note="">{customerServiceCopy[market].orderNote}</span>}</p>}
  {/* How she pays and what happens next, said once on this page: one quiet box of three lines (it was three stacked pills). */}
  {!oneStep&&<><ul className="space-y-1.5 rounded-card bg-emerald-soft px-3.5 py-3 text-xs font-semibold leading-5 text-foreground sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-1.5 sm:space-y-0" data-form-facts="">
   <li className="flex items-center gap-2"><FACT_ICON.payment className="h-4 w-4 shrink-0 text-success" aria-hidden="true"/>{priceWords.payLater}</li>
   <li className="flex items-center gap-2"><FACT_ICON.call className="h-4 w-4 shrink-0 text-success" aria-hidden="true"/>{copy.formCall}</li>
   <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true"/>{copy.formNoCard}</li>
  </ul>
  {/* The delivery country is the store's country and cannot be changed: orders for another country go to that country's store. */}
  <div className="rounded-card border border-border bg-muted/50 px-3.5 py-3" data-delivery-country={market}>
   <p className="flex items-center justify-between gap-3 text-sm"><span className="font-extrabold">{copy.formCountry}</span><span className="inline-flex items-center gap-1.5 font-bold"><Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true"/>{marketExperience[market].regionName}</span></p>
   <p className="mt-1 text-xs leading-5 text-muted-foreground">{copy.formCountryFixed(marketExperience[market].regionName)} · {copy.formGiftNote}</p>
   {customerServiceCopy[market].orderNote&&<p className="mt-1.5 text-xs font-bold leading-5 text-foreground" data-order-note="">{customerServiceCopy[market].orderNote}</p>}
  </div></>}
  <div><label htmlFor="cod-name" className="block text-sm font-extrabold">{copy.formName}</label>
   <input id="cod-name" className={field} name="name" autoComplete="name" enterKeyHint="next" required aria-required="true" value={form.name} onChange={e=>update("name",e.target.value)} onBlur={()=>blur("name")} {...described("name")}/>{err("name")}</div>
  <div><label htmlFor="cod-phone" className="block text-sm font-extrabold">{copy.formPhone}</label>
   <div className="mt-1.5 flex items-stretch gap-2" dir="ltr">
    <span className="grid min-w-16 place-items-center rounded-card border border-border bg-muted px-3 text-sm font-bold" aria-hidden="true">{dialCode[market]}</span>
    <input id="cod-phone" className="field block min-h-12 w-full text-base" name="tel" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="next" required aria-required="true" placeholder={phoneExample(market)} value={form.phone} onChange={e=>update("phone",e.target.value)} onBlur={()=>blur("phone")} {...described("phone")}/>
   </div>{err("phone")}</div>
  {oneStep&&<div><label htmlFor="cod-phone2" className="block text-sm font-bold text-muted-foreground">{copy.formPhone2}</label>
   <input id="cod-phone2" className={field} dir="ltr" name="tel2" type="tel" inputMode="tel" autoComplete="off" enterKeyHint="next" value={second} onChange={e=>updateSecond(e.target.value)} onBlur={()=>{setSecondTouched(true);if(secondError)fieldError("phone2");}} {...(secondTouched&&secondError?{"aria-invalid":true,"aria-describedby":"cod-phone2-error"}:{})}/>
   {secondTouched&&secondError&&<p id="cod-phone2-error" role="alert" className="mt-1 text-xs font-bold text-destructive">{copy.errPhone2}</p>}</div>}
  {region}
  <div><label htmlFor="cod-city" className="block text-sm font-extrabold">{chromeCopy(market).formCity}</label>
   <input id="cod-city" className={field} name="city" autoComplete="address-level2" enterKeyHint="next" required aria-required="true" value={form.city} onChange={e=>update("city",e.target.value)} onBlur={()=>blur("city")} {...described("city")}/>{err("city")}</div>
  <div><label htmlFor="cod-address" className="block text-sm font-extrabold">{copy.formAddress}</label>
   <textarea id="cod-address" className={field+" min-h-20 py-3"} name="address" autoComplete="street-address" required aria-required="true" rows={2} placeholder={copy.formAddressHint} value={form.address} onChange={e=>update("address",e.target.value)} onBlur={()=>blur("address")} {...described("address")}/>{err("address")}</div>
  {!oneStep&&<div><label htmlFor="cod-notes" className="block text-sm font-bold text-muted-foreground">{copy.formNote}</label>
   <input id="cod-notes" className={field} name="notes" autoComplete="off" enterKeyHint="done" value={form.notes} maxLength={200} onChange={e=>update("notes",e.target.value)} onBlur={()=>blur("notes")} {...described("notes")}/>{err("notes")}</div>}
  {/* Below every field, small and quiet, and nothing of the order waits for them: an order with two empty boxes is the same order. */}
  {onConsent&&consentShown(market)&&<div role="group" aria-labelledby="cod-consent-title" className="space-y-2.5 border-t border-border pt-3" data-consent-boxes="">
   <p id="cod-consent-title" className="text-xs font-bold text-muted-foreground">{copy.consentBoxesTitle}</p>
   {CONSENT_KINDS.map(k=><label key={k} className="flex min-h-11 cursor-pointer items-start gap-2.5 text-xs leading-6 text-muted-foreground">
    <input type="checkbox" name={"consent-"+k} className="mt-0.5 h-5 w-5 shrink-0" checked={ticks[k]} onChange={e=>tick(k,e.target.checked)} data-consent-box={k}/><span>{copy.consentBoxes[k]}</span></label>)}
   <p className="text-xs leading-6 text-muted-foreground" data-consent-free="">{copy.consentBoxesFree} <a className="ym-link text-xs" href={"/"+market+"/info/privacy"} data-consent-privacy="">{copy.consentBoxesLink}</a></p>
  </div>}
 </form>;
}
