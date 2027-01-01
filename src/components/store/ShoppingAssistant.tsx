import {PlacePicture} from "./PlacePicture";
import {whole} from "@/lib/store/whole-numbers";
import {assistantPage} from "@/lib/store/assistant-page";
import {offerFixturesRequested,previewCatalogActive} from "@/lib/store/offer-source";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {Check,MessageCircle,Plus,Send,ShieldCheck,X} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {countryName,marketGreeting,nextContext,startingQuestions,type AssistantLink,type AssistantMessage} from "@/lib/store/shop-assistant";
import {forget,greetedThisVisit,markGreeted,mayRemember,readMemory,remember,startMemory} from "@/lib/store/assistant-memory";
import {converse,hiddenNumbers,NEW_CONVERSATION,type Conversation} from "@/lib/store/assistant-conversation";
import {lookupOrder} from "@/lib/store/order-lookup";
import {fetchCheckoutState,orderingPaused} from "@/lib/store/order-client";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {customerFormOn,sendMessage} from "@/lib/store/customer-message";
import {CustomerMessageForm} from "./CustomerMessageForm";
import {ASSISTANT_EVENT} from "@/lib/store/assistant-open";
import {scrollBehavior,trapTab} from "@/lib/store/a11y";
import {productMediaPath} from "@/lib/store/product-media";
import {addToCart} from "@/lib/store/shop-cart";
import {readCatalogView} from "@/lib/store/catalog-view-client";
import {useStoreOffers} from "@/lib/store/store-offers";
import {storeSection} from "@/lib/store/sections";
import {useListedSections} from "@/lib/store/listed-sections";
import {HELPER_LEARNS} from "@/lib/store/helper-learns";
import {withoutPerson} from "../../../supabase/functions/_shared/assistant/reply-check";
import {track} from "@/lib/analytics/analytics";

// Paid answers need three switches: this public flag, the server secret and the market's budget row. All off until launch.
const apiEnabled=!offerFixturesRequested && import.meta.env.VITE_YAWMIYATI_SHOP_ASSISTANT_API_ENABLED==="true";
const {origin:supabaseUrl,key:publishableKey}=publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL,import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
type ServerReply={reply:string;products:string[];add_to_cart:string|null;handover:boolean};
/** The paid answer, or null when the server says "answer locally" (policy question, budget spent, switched off, unverified reply). */
async function requestAssistance(question:string,market:MarketCode,voice:string,history:AssistantMessage[],pageTitle:string|null,signal:AbortSignal):Promise<ServerReply|null>{
 if(!apiEnabled||!supabaseUrl||!publishableKey)return null;
 const base=new URL(supabaseUrl);
 if(base.protocol!=="https:"||base.pathname!=="/"||base.search||base.hash)return null;
 const response=await fetch(new URL("/functions/v1/yawmiyati-shopping-assistant",base),{
  method:"POST",headers:{"content-type":"application/json","apikey":publishableKey,"authorization":"Bearer "+publishableKey},
  body:JSON.stringify({market,voice,message:withoutPerson(question),history:history.slice(-6).map(m=>({role:m.role,text:withoutPerson(m.text).slice(0,500)})),...(pageTitle?{page:{title:pageTitle.slice(0,300)}}:{})}),
  cache:"no-store",redirect:"error",signal
 });
 if(!response.ok)return null;
 const data:unknown=await response.json();
 if(!data||typeof data!=="object"||(data as {fallback?:unknown}).fallback===true)return null;
 const d=data as Record<string,unknown>;
 if(typeof d["reply"]!=="string"||!d["reply"].trim()||d["reply"].length>900)return null;
 return {reply:d["reply"].trim(),products:(Array.isArray(d["products"])?d["products"]:[]).filter((s):s is string=>typeof s==="string").slice(0,3),
  add_to_cart:typeof d["add_to_cart"]==="string"?d["add_to_cart"]:null,handover:d["handover"]===true};
}

function ProductCard({item,market,primary}:{item:PublicListing;market:MarketCode;primary:boolean}){
 const copy=assistantCopy(market),[added,setAdded]=useState(false);
 const add=()=>{addToCart(market,{kind:"item",listing_id:item.listing_id,slug:item.slug,title:item.title,image:item.image??null,quantity:1});setAdded(true);
  track("add_to_cart",{market,slug:item.slug,quantity:1,value_minor:item.price_minor,source:"assistant"});};
 const hint=item.offer?copy.offerHint:item.kind==="bundle"?copy.setHint:item.is_new?copy.newHint:"";
 return <li className="flex items-center gap-3 rounded-card border border-border bg-card p-2" data-assistant-product={item.slug}>
  <a href={`/${market}/p/${encodeURIComponent(item.slug)}`} className="h-14 w-14 flex-none overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{item.image&&<img src={productMediaPath(item.image,360)} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
  <div className="min-w-0 flex-1"><a href={`/${market}/p/${encodeURIComponent(item.slug)}`} className="flex min-h-11 items-center text-note font-medium leading-5 hover:underline"><span className="line-clamp-2">{whole(item.title)}</span></a>
   <p className="mt-0.5 text-xs"><span className="ym-price text-sm">{formatPrice(item.price_minor,market)}</span></p>{hint&&<p className="text-2xs leading-4 text-muted-foreground">{hint}</p>}</div>
  <button type="button" onClick={add} disabled={added} aria-label={(added?copy.added:copy.addToCart)+": "+item.title} className={"btn-icon disabled:opacity-100 "+(added?"bg-success/10 text-success hover:bg-success/10":primary?"bg-primary text-primary-foreground hover:bg-primary-hover":"border border-border")}>{added?<Check className="h-5 w-5" aria-hidden="true"/>:<Plus className="h-5 w-5" strokeWidth={2.2} aria-hidden="true"/>}</button>
 </li>;
}
/** Two products side by side: picture, name, price and "add to cart" for each. Published facts only. */
function Compare({pair,market}:{pair:readonly PublicListing[];market:MarketCode}){
 const copy=assistantCopy(market);
 return <ul className="mt-3 grid grid-cols-2 gap-2" data-assistant-compare="">{pair.map(item=><CompareCard key={item.listing_id} item={item} market={market} priceLabel={copy.comparePrice}/>)}</ul>;
}
function CompareCard({item,market,priceLabel}:{item:PublicListing;market:MarketCode;priceLabel:string}){
 const copy=assistantCopy(market),[added,setAdded]=useState(false),href=`/${market}/p/${encodeURIComponent(item.slug)}`;
 const add=()=>{addToCart(market,{kind:"item",listing_id:item.listing_id,slug:item.slug,title:item.title,image:item.image??null,quantity:1});setAdded(true);
  track("add_to_cart",{market,slug:item.slug,quantity:1,value_minor:item.price_minor,source:"assistant"});};
 return <li className="flex min-w-0 flex-col rounded-card border border-border bg-card p-2" data-assistant-product={item.slug}>
  <a href={href} className="block aspect-square overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{item.image&&<img src={productMediaPath(item.image,360)} alt="" width={160} height={160} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
  <a href={href} className="mt-2 flex min-h-11 items-start text-note font-medium leading-5 hover:underline"><span className="line-clamp-3">{whole(item.title)}</span></a>
  <p className="mb-2 mt-1 text-xs text-muted-foreground">{priceLabel}: <span className="ym-price text-sm text-foreground">{formatPrice(item.price_minor,market)}</span></p>
  <button type="button" onClick={add} disabled={added} className={"btn-compact mt-auto w-full gap-1 whitespace-nowrap px-1 text-xs disabled:opacity-100 "+(added?"btn-outline text-success":"btn-primary")}>{added?<Check className="h-4 w-4" aria-hidden="true"/>:<Plus className="h-4 w-4" aria-hidden="true"/>}{added?copy.added:copy.addToCart}</button>
 </li>;
}
const Links=({links}:{links:readonly AssistantLink[]})=><p className="mt-2 flex flex-wrap gap-x-4 text-note">{links.map(l=><a key={l.href} href={l.href} {...(l.external?{target:"_blank",rel:"noopener noreferrer"}:{})} className="ym-link text-note">{l.label}</a>)}</p>;

export function ShoppingAssistant({market,products,productPage}:{market:MarketCode;products:readonly PublicListing[];productPage?:boolean}){
 const copy=assistantCopy(market);
 const [open,setOpen]=useState(false);
 const [messages,setMessages]=useState<AssistantMessage[]>([{role:"assistant",text:marketGreeting(market)}]);
 const [draft,setDraft]=useState(""),[busy,setBusy]=useState(false);
 // Memory of an earlier visit: "ask" until a clear yes or no, and only once a product was shown. A "no" is not written down.
 const [memory,setMemory]=useState<"ask"|"on"|"no"|"gone"|"failed">("ask"),greeted=useRef("");
 const scrollRef=useRef<HTMLDivElement>(null),inputRef=useRef<HTMLInputElement>(null),abortRef=useRef<AbortController|null>(null),queued=useRef("");
 // What a follow-up («والثاني كم سعره؟», «في أرخص؟») is about: the cards last shown and the product question last asked.
 // Kept in this tab only and gone when the page is left. The order number and phone of a support question go to the order
 // look-up and, when the customer opens a case, to the store's message function: nowhere else.
 const conversation=useRef<Conversation>(NEW_CONVERSATION);
 // What the assistant recommends from: this page's rows when it has them; else, for each question that may be answered
 // with products, only the products that answer it, asked from the store ("assistant" view, 26 Dec 2026; before: the whole
 // released catalogue, read when the assistant was opened). Nothing is fetched until the shopper opens the assistant, a
 // question about payment, delivery, returns or health asks for no product at all, and never in the local preview catalogue.
 const live=open&&!previewCatalogActive();
 const offers=useStoreOffers(market,live);
 // The sections the assistant names are the ones the store lists (the header and the home strip show the same ones).
 const listed=useListedSections(market);
 // A new answer is brought into view from its start: the shopper's own question goes to the top of the box when the answer
 // is taller than what is left (four cards, a comparison); a short answer simply ends at the bottom.
 useEffect(()=>{const el=scrollRef.current;if(!el||typeof el.scrollTo!=="function")return;
  const asked=el.querySelectorAll<HTMLElement>("[data-assistant-message=visitor]"),last=asked[asked.length-1];
  // Little room (a small phone with its keyboard open): the answer itself, not the question above it.
  const said=el.querySelectorAll<HTMLElement>("[data-assistant-message=assistant]"),reply=said[said.length-1];
  if(!busy&&last&&reply&&el.clientHeight<220&&last.compareDocumentPosition(reply)&Node.DOCUMENT_POSITION_FOLLOWING){el.scrollTo({top:reply.getBoundingClientRect().top-el.getBoundingClientRect().top+el.scrollTop-4,behavior:scrollBehavior()});return;}
  const from=last?last.getBoundingClientRect().top-el.getBoundingClientRect().top+el.scrollTop-8:0;
  // Nothing asked yet: her greeting is read from its first word (it was cut where the suggestions below it need more room than the window has).
  if(!last){el.scrollTo({top:0});return;}
  el.scrollTo({top:el.scrollHeight-from>el.clientHeight?from:el.scrollHeight,behavior:scrollBehavior()});},[messages,busy]);
 // Focus goes into the sheet when it opens and back to where it was (the tab-bar button, the product link) when it closes.
 const opener=useRef<HTMLElement|null>(null),sheetRef=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(open){opener.current=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:null;inputRef.current?.focus({preventScroll:true});return;}
  abortRef.current?.abort();setBusy(false);
  const back=opener.current;opener.current=null;
  if(back&&document.contains(back))back.focus({preventScroll:true});
 },[open]);
 // Phones: the sheet fills exactly the part of the screen the keyboard leaves free, so the input never hides under it
 // (iPhone Safari keeps the layout height when the keyboard opens; Android Chrome shrinks it; visualViewport covers both).
 useEffect(()=>{
  if(!open)return;
  const el=sheetRef.current,vv=window.visualViewport;
  if(!el||!vv)return;
  const fit=()=>{el.style.setProperty("--ym-vvh",Math.round(vv.height)+"px");el.style.setProperty("--ym-vvt",Math.round(vv.offsetTop)+"px");
   el.toggleAttribute("data-tight",vv.height<400);
   const box=scrollRef.current;if(box)box.scrollTop=box.querySelector("[data-assistant-message=visitor]")?box.scrollHeight:0;};
  fit();vv.addEventListener("resize",fit);vv.addEventListener("scroll",fit);
  return()=>{vv.removeEventListener("resize",fit);vv.removeEventListener("scroll",fit);};
 },[open]);
 useEffect(()=>()=>abortRef.current?.abort(),[]);
 useEffect(()=>{document.body.classList.toggle("yawmiyati-assistant-open",open);return()=>document.body.classList.remove("yawmiyati-assistant-open");},[open]);
 useEffect(()=>{setMessages([{role:"assistant",text:marketGreeting(market)}]);setDraft("");conversation.current=NEW_CONVERSATION;greeted.current="";setMemory("ask");},[market]);
 // A later visit: what was remembered is read from the store again, with today's prices, and only when she opens the window.
 useEffect(()=>{
  if(!open||greeted.current===market)return;
  greeted.current=market;
  const kept=readMemory(market);if(!kept)return;
  setMemory("on");
  if(kept.voice&&!conversation.current.voice)conversation.current={...conversation.current,voice:kept.voice};
  if(!kept.slugs.length||greetedThisVisit(market)||previewCatalogActive())return;
  let left=false;
  void readCatalogView(market,"rows",{slugs:kept.slugs},{kept:true}).then(v=>{
   const shown=kept.slugs.map(s=>v.rows.find(r=>r.slug===s)).filter((r):r is PublicListing=>!!r&&mayRemember(r)).slice(0,3),section=shown[0]?storeSection(market,shown[0].approved_category_slugs![0]!):null;
   if(left||!section||!readMemory(market))return;
   markGreeted(market);const back=assistantCopy(market,kept.voice??market);
   // Only as the first thing in the window: never in the middle of a conversation. It takes the place of the first greeting: one welcome, not two (1 Jan 2027).
   setMessages(prev=>{if(prev.length!==1)return prev;conversation.current={...conversation.current,ctx:{shown}};return [{role:"assistant",text:back.backAgain(section.name),products:shown,links:[],resume:section.slug,options:[{label:back.backYes,question:section.name}]}];});
  }).catch(()=>{/* nothing remembered is shown */});
  return()=>{left=true;};
 },[open,market]);
 async function send(value:string,source:"typed"|"suggestion"|"page"|"option"="typed",shownAs?:string){
  const question=value.trim();
  if(!question||busy||question.length>500)return;
  const history=messages.filter(m=>!m.support).slice(-6);
  const controller=new AbortController();abortRef.current?.abort();abortRef.current=controller;
  setBusy(true);setDraft("");
  // A phone, an e-mail or a card number is shown with its middle hidden: the screen may be shared.
  const own:AssistantMessage={role:"visitor",text:hiddenNumbers(shownAs??question)};
  setMessages(prev=>[...prev.slice(-15),own]);
  const before=conversation.current;
  // The free, exact answer first; the paid model is asked only when the rules are not sure (`unsure`), never about policies.
  // The open product page's facts count only while that page is on screen.
  const page=assistantPage(),onPage=page&&decodeURIComponent(window.location.pathname).endsWith("/p/"+page.slug)?page:null;
  const turn=await converse(question,market,before,{products,freeDeliveryMinor:offers.free_delivery?.threshold_minor??null,page:onPage,listed:listed.map(s=>s.name),
   read:async q=>{if(previewCatalogActive())return {rows:[],stocked:false};const v=await readCatalogView(market,"assistant",{q},{kept:true});return {rows:v.rows,stocked:v.stocked};},
   related:async slug=>products.length?products:previewCatalogActive()?[]:(await readCatalogView(market,"related",{slug},{kept:true})).rows,
   lookup:f=>lookupOrder(market,f),send:(id,topic,m)=>sendMessage(market,id,topic,m),formOn:customerFormOn,ordering:()=>fetchCheckoutState(market),paused:()=>orderingPaused(market),now:()=>Date.now(),id:()=>crypto.randomUUID()},source!=="typed");
  if(controller.signal.aborted){
   // A case that was opened is remembered even when the sheet was closed meanwhile, so asking again does not open another.
   if(turn.support)conversation.current=turn.conversation;
   return;
  }
  if(turn.support||!turn.local){
   // Only that a support question was answered: never the words, the numbers or the kind of problem.
   track("assistant_answer",{market,intent:"support",products:0,paid:false,source});
   conversation.current=turn.conversation;
   setMessages(prev=>[...prev.map(m=>m===own?{...m,support:true}:m).slice(-15),turn.message]);setBusy(false);return;
  }
  const local=turn.local;let answer=turn.message,paid=false;
  // An answer the owner approved for this question comes first; what has none goes on the weekly list, without the person (helper-learning.ts).
  let approved=false;
  if(HELPER_LEARNS&&turn.unsure&&source==="typed"&&!previewCatalogActive())try{
   const learn=await import("@/lib/store/helper-learning"),known=await learn.approvedAnswer(market,question);
   if(known){answer={role:"assistant",text:known,products:[],links:[]};approved=true;}else learn.noteUnanswered(market,local.intent==="products"?"product":"question",question);
  }catch{/* the ordinary answer stands */}
  if(apiEnabled&&turn.unsure&&!approved&&!previewCatalogActive()){
   try{
    const pageTitle=(productPage??/\/(p|set)\/[^/]+\/?$/.test(window.location.pathname))?document.querySelector("main h1")?.textContent??null:null;
    const server=await requestAssistance(question,market,turn.conversation.voice??market,history,pageTitle,AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));
    if(server){
     // The paid answer names products by slug: this page's rows, or exactly those products read from the store.
     const named=[...new Set([...server.products,...(server.add_to_cart?[server.add_to_cart]:[])])];
     const known=products.length||!named.length?products:(await readCatalogView(market,"rows",{slugs:named},{kept:true}).catch(()=>({rows:[] as PublicListing[]}))).rows;
     const bySlug=new Map(known.map(r=>[r.slug,r]));
     answer={role:"assistant",text:server.reply,products:server.products.map(s=>bySlug.get(s)).filter((r):r is PublicListing=>!!r),addSlug:server.add_to_cart,
      links:[],...(server.handover&&await customerFormOn()?{person:"other" as const}:{})};paid=true;
    }
   }catch{ /* fail closed to the verified local answer */ }
  }
  if(controller.signal.aborted)return;
  // What was asked is never sent to analytics: only the kind of question and whether products were found.
  track("assistant_answer",{market,intent:local.intent,products:answer.products?.length??0,paid,source});
  conversation.current=paid?{...turn.conversation,ctx:nextContext(before.ctx,question,{...local,products:answer.products??[]})}:turn.conversation;
  if(answer.products?.length)remember(market,answer.products,turn.conversation.voice);
  setMessages(prev=>[...prev.slice(-15),answer]);setBusy(false);
 }
 /** «نعم، نكمل»: more products of the section she asked about, and the way to all of it. Read from the store, never guessed from words. */
 async function goOn(slug:string,label:string){
  if(busy)return;
  const words=assistantCopy(market,conversation.current.voice??market),section=storeSection(market,slug),had=new Set(messages.flatMap(m=>m.products??[]).map(p=>p.listing_id));
  setBusy(true);setMessages(prev=>[...prev,{role:"visitor",text:label}]);
  const more=(await readCatalogView(market,"section",{slug},{kept:true}).catch(()=>({rows:[] as PublicListing[]}))).rows.filter(r=>!had.has(r.listing_id)&&mayRemember(r)).slice(0,3);
  if(more.length){conversation.current={...conversation.current,ctx:{shown:more}};remember(market,more,conversation.current.voice);}
  track("assistant_answer",{market,intent:"products",products:more.length,paid:false,source:"option"});
  setMessages(prev=>[...prev,{role:"assistant",text:more.length?words.moreLead:words.noMore,products:more,links:section?[{label:section.name,href:`/${market}/c/${slug}`}]:[]}]);setBusy(false);
 }
 const spoken=assistantCopy(market,conversation.current.voice??market);
 const forgetAll=()=>{forget(market);conversation.current=NEW_CONVERSATION;setMessages([{role:"assistant",text:marketGreeting(market)}]);setMemory("gone");inputRef.current?.focus({preventScroll:true});};
 const agree=()=>{if(!startMemory(market)){setMemory("failed");return;}markGreeted(market);remember(market,messages.flatMap(m=>m.products??[]).slice(-6),conversation.current.voice);setMemory("on");inputRef.current?.focus({preventScroll:true});};
 const showedProducts=messages.some(m=>m.products?.length);
 // Other parts of the page can open the assistant, optionally with a first question (product page, empty search).
 useEffect(()=>{
  const onOpen=(e:Event)=>{const q=String((e as CustomEvent<{question?:string}>).detail?.question??"");setOpen(true);track("assistant_opened",{market,source:q?"page_question":"page"});if(q)queued.current=q;};
  window.addEventListener(ASSISTANT_EVENT,onOpen);return()=>window.removeEventListener(ASSISTANT_EVENT,onOpen);
 },[market]);
 useEffect(()=>{if(open&&queued.current&&!busy){const q=queued.current;queued.current="";void send(q,"page");}});
 function submit(e:FormEvent){e.preventDefault();void send(draft);}
 const toggle=()=>{setOpen(v=>{if(!v)track("assistant_opened",{market,source:"button"});return !v;});};
 // Phones: no floating bubble (it opens from the tab bar's «اسأل» and from the product page) and a full-screen sheet.
 // From 640 px up: the bubble in the corner and a panel above it, as before.
 // Beside the order form of the one-step order (one-step-order.ts) the floating button would lie on the form's fields and its
 // send button: there it is left out, and the page's own "ask about this product" button opens the same helper.
 // On a product page it waits until the order button has gone by (1 Jan 2027): on a laptop it lay on the total at the door.
 return <div dir="rtl" data-shopping-assistant="" data-open={open?"":undefined} className="z-[70] sm:fixed sm:bottom-6 sm:end-6 sm:[body:has([data-one-step-order])_&:not([data-open])]:hidden sm:[body.yawmiyati-order-ahead_&:not([data-open])]:hidden" onKeyDown={e=>{if(!open)return;if(e.key==="Escape")setOpen(false);else trapTab(e,e.currentTarget);}}>
  {open&&<section ref={sheetRef} role="dialog" aria-label={copy.title} aria-modal="true" className="ym-assistant-sheet group/sheet flex flex-col overflow-hidden bg-card sm:mb-3 sm:h-[min(74dvh,580px)] sm:max-h-[calc(100dvh-5rem)] sm:w-[min(calc(100vw-24px),390px)] sm:rounded-media sm:border sm:border-border sm:shadow-lift">
   {/* Phone: a sheet from the bottom with a handle; her small face, her name and what she is in one row, and a clear close button. */}
   <span className="ym-sheet-handle sm:hidden" aria-hidden="true"/>
   <header className="flex shrink-0 items-center gap-2.5 border-b border-border/60 px-4 pb-2.5 pt-1 text-foreground group-data-[tight]/sheet:py-0.5 sm:bg-blush sm:py-3"><PlacePicture id={busy?"guide-face-thinking":"guide-face-happy"} sizes="40px" className="h-9 w-9 shrink-0 rounded-full bg-blush object-cover object-top sm:h-11 sm:w-11 sm:bg-card"><span className="grid h-9 w-9 place-items-center rounded-full bg-blush text-primary"><MessageCircle className="h-5 w-5" aria-hidden="true"/></span></PlacePicture><div className="min-w-0 flex-1"><h2 className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 sm:block"><span className="ym-guide-tag text-sm">{copy.title}</span><span className="text-xs font-normal text-muted-foreground sm:mt-0.5 sm:block group-data-[tight]/sheet:hidden" data-assistant-what=""><span className="sm:hidden" aria-hidden="true">· </span>{copy.subtitle}</span></h2></div><button type="button" onClick={()=>setOpen(false)} className="btn-icon border border-border bg-card hover:text-primary" aria-label={copy.closeDialog} data-assistant-close=""><X className="h-5 w-5" aria-hidden="true"/></button></header>
   <div className="flex items-center gap-2 border-b px-4 py-2 text-2xs leading-5 text-muted-foreground group-data-[tight]/sheet:hidden [@media(max-height:560px)]:hidden sm:py-3"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/>{copy.privacy}</div>
   <div ref={scrollRef} tabIndex={-1} aria-live="polite" aria-relevant="additions" className={"min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 group-data-[tight]/sheet:py-2 sm:py-5"+(messages.length===1?" bg-background":"")}>
    {messages.map((m,i)=><div key={i} data-assistant-message={m.role} className={"relative z-10 flex "+(m.role==="visitor"?"justify-start":"justify-end")}><div className={"max-w-[92%] rounded-card px-4 py-3 text-sm leading-7 "+(m.role==="visitor"?"rounded-ss-control bg-primary text-primary-foreground":"rounded-se-control bg-muted text-foreground")}>
     <p dir="auto" className="whitespace-pre-wrap">{m.text}</p>
     {m.compare&&m.compare.length===2&&<Compare pair={m.compare} market={market}/>}
     {m.products&&m.products.length>0&&!(m.compare&&m.compare.length===2)&&<ul className="mt-3 space-y-2">{m.products.map(p=><ProductCard key={p.listing_id} item={p} market={market} primary={m.addSlug===p.slug||m.products!.length===1}/>)}</ul>}
     {m.links&&m.links.length>0&&<Links links={m.links}/>}
     {m.person&&<div className="mt-3"><CustomerMessageForm market={market} topic={m.person} folded={!m.formOpen}/></div>}
     {m.options&&m.options.length>0&&i===messages.length-1&&<div className="mt-3 flex flex-wrap gap-2" data-assistant-options="">{m.options.map(o=><button key={o.label} type="button" disabled={busy} onClick={()=>{scrollRef.current?.focus({preventScroll:true});void(m.resume?goOn(m.resume,o.label):send(o.question,"option",o.label));}} className="ym-option ym-option-on h-auto min-h-11 whitespace-normal border-primary/20 bg-card py-2 text-note font-bold hover:border-primary">{o.label}</button>)}</div>}
    </div></div>)}
    {messages.length===1&&!messages[0]!.resume&&<div className="flow-root space-y-2" data-assistant-starts="">
     {/* A new talk: she waves from behind her greeting, in the room the questions leave free. She floats, so a question too long to stand beside her goes under her, never over her. */}
     <div /* rtl-ok: the end side; `float: inline-end` is unknown to the oldest phones we support */ className="float-left -mt-6 hidden h-32 w-32 min-[340px]:block group-data-[tight]/sheet:hidden" aria-hidden="true"><PlacePicture id="helper-greeting" sizes="128px" soon className="h-full w-full object-contain"/></div>
     {startingQuestions(market,listed.map(s=>s.slug),typeof window==="undefined"?null:/\/c\/([^/?#]+)/.exec(window.location.pathname)?.[1]??null).map(s=><button key={s} type="button" disabled={busy} onClick={()=>{scrollRef.current?.focus({preventScroll:true});void send(s,"suggestion");}} className="ym-option ym-option-on !flex h-auto w-fit justify-start whitespace-normal border-primary/20 py-2 text-start text-note font-bold hover:border-primary">{s}</button>)}</div>}
    {/* Asked once, after a product was shown; without an answer nothing is kept. */}
    {memory==="ask"&&showedProducts&&!busy&&<div className="rounded-card border border-border px-4 py-3 text-note leading-6" data-assistant-memory="ask"><p dir="auto">{spoken.memoryAsk}</p>
     <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={agree} className="btn-outline btn-compact">{spoken.memoryYes}</button><button type="button" onClick={()=>{setMemory("no");inputRef.current?.focus({preventScroll:true});}} className="btn-outline btn-compact">{spoken.memoryNo}</button></div></div>}
    {memory==="on"&&<p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground" data-assistant-memory="on"><span dir="auto">{spoken.memoryOn}</span><button type="button" onClick={forgetAll} className="ym-link min-h-11 text-xs">{spoken.memoryForget}</button></p>}
    {(memory==="gone"||memory==="failed")&&<p dir="auto" className="text-xs text-muted-foreground" data-assistant-memory={memory}>{memory==="gone"?spoken.memoryGone:spoken.memoryFailed}</p>}
    {/* The guide thinks while she looks. The picture is asked for when the window opens, so it is there when it is needed. */}
    <div className={busy?"flex justify-end":"hidden"} data-assistant-thinking=""><div className="flex items-end gap-3 overflow-hidden rounded-card rounded-se-control bg-muted px-4 pt-3">
     <span className="h-16 shrink-0 overflow-hidden" aria-hidden="true"><PlacePicture id="guide-thinking" sizes="44px" soon className="h-40 w-auto max-w-none"/></span>
     <p role="status" className="pb-3 text-sm text-muted-foreground">{busy?copy.thinking:""}</p></div></div>
   </div>
   <form onSubmit={submit} className="flex shrink-0 items-center gap-2 border-t bg-card p-3 group-data-[tight]/sheet:py-1"><input ref={inputRef} aria-label={copy.inputLabel} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={500} placeholder={copy.placeholder} enterKeyHint="send" className="field min-w-0 flex-1 text-base sm:text-sm" readOnly={busy} aria-busy={busy||undefined}/><button type="submit" aria-label={copy.sendLabel} disabled={busy||!draft.trim()} className="btn-icon bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-40"><Send className="h-5 w-5 -scale-x-100" aria-hidden="true"/></button></form>
  </section>}
  <button type="button" onClick={toggle} aria-expanded={open} aria-label={open?copy.closeLabel:copy.openLabel} data-assistant-bubble="" className={"btn-outline group hidden shadow-lift hover:-translate-y-1 sm:flex "+(open?"btn-compact":"h-14 ps-2.5 pe-5")}>
   {open?<X className="h-6 w-6" aria-hidden="true"/>:<PlacePicture id="help-button" sizes="40px" className="h-10 w-10 rounded-full bg-emerald-soft object-cover object-top"><MessageCircle className="h-6 w-6" aria-hidden="true"/></PlacePicture>}<span className="text-sm">{open?copy.closeLabel:copy.openLabel}</span>
  </button>
 </div>;
}
