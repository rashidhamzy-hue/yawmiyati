import {BrandLogo} from "./BrandLogo";
import {watchTyped} from "@/lib/store/typed-form";
import {PlacePicture} from "./PlacePicture";
import {SellerLine} from "./SellerLine";
import {SocialButtons} from "./SocialButtons";
import {StoreEmail} from "./StoreEmail";
import {useStoreOffers} from "@/lib/store/store-offers";
import {Fragment,lazy,Suspense,useEffect,useRef,useState} from "react";
import {COUNTRY_SLOT_CLASS} from "@/lib/store/visitor-country";
// Shown only to visitors outside this store's country, after the page is interactive.
const CountryNotice=lazy(()=>import("./CountryNotice"));
import type {ReactNode} from "react";
import {Check,ChevronDown,Home,LayoutGrid,Menu,MessageCircle,Search,ShoppingBag,Tag,X} from "lucide-react";
import {sectionTileImage,type StoreSection} from "@/lib/store/sections";
import {openAssistant} from "@/lib/store/assistant-open";
import {useOfferVersions} from "@/lib/store/offer-source";
import {useOfferCart} from "@/lib/store/offer-cart";
import {cartCount,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {chromeCopy,type ChromeCopy} from "@/lib/store/chrome-copy";
import {StoreSearchOverlay} from "./StoreSearchOverlay";
import {marketIdentity} from "@/lib/store/market-identity";
import {marketExperience} from "@/lib/store/market-experience";
import {markets,type MarketCode} from "@/lib/store/markets";
import { Flag } from "./Flag";
import {useListedSections} from "@/lib/store/listed-sections";
import {customerServiceCopy,topStrip} from "@/lib/store/customer-service-copy";
import {BRAND} from "@/lib/brand";
import {ShoppingAssistant} from "./ShoppingAssistantDeferred";

const countryCodes:MarketCode[]=["sa","ae","om","eg","iq"];
const tab="flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-2xs font-bold leading-4";
/** The sections as small picture tiles: the desktop panel and the phone menu show the same grid. */
function SectionGrid({path,sections,className,onPick}:{path:string;sections:readonly StoreSection[];className:string;onPick?:()=>void}){
 return <ul className={"grid gap-x-3 gap-y-4 "+className} data-section-grid="">{sections.map((c,i)=><li key={c.slug}><a href={path+"/c/"+c.slug} onClick={onPick} className="group flex flex-col items-center gap-1.5 rounded-card text-center"><span className={"grid aspect-square w-full place-items-center overflow-hidden rounded-card "+PANEL_TINTS[i%PANEL_TINTS.length]}><PlacePicture id={`section-${c.slug}`} sizes="96px" className="h-[78%] w-[78%] object-contain">{(t=><img src={t.src} srcSet={t.srcSet} sizes="96px" alt="" width={80} height={80} loading="lazy" className="h-full w-full object-cover"/>)(sectionTileImage(c))}</PlacePicture></span><span className="text-xs font-bold leading-4 group-hover:underline">{c.name}</span></a></li>)}</ul>;
}
/** The desktop menu after «الأقسام» (which opens the panel of sections). «وصل حديثًا» is left out: the public data knows only a yes or no for "new", no date (SESSION-M4.md). */
const PANEL_TINTS=["bg-blush","bg-emerald-soft","bg-gold-soft","bg-surface"] as const;
const navLinks=(c:ChromeCopy)=>[[c.navOffers,"/offers"],[c.navAll,"/search"],[c.navHelp,"/info/help"]] as const;

/** Cart shortcut appears only while approved offers are active and this market's cart has selections. */
function OfferCartLink({market}:{market:MarketCode}){
 const offers=useOfferVersions(market),cart=useOfferCart(market);
 if(offers.state!=="ready"||!cart.lines.length)return null;
 return <a href={"/"+market+"/cart"} className="tap relative grid place-items-center rounded-full border border-border bg-card transition-colors hover:border-primary/40 hover:text-primary"><ShoppingBag className="h-[19px] w-[19px]" aria-hidden="true"/><span className="sr-only">{shopCopy(market).cartWith(cart.lines.length)}</span><span aria-hidden="true" className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-2xs font-extrabold text-primary-foreground" data-offer-cart-count>{cart.lines.length}</span></a>;
}
/** Cart shortcut for released products chosen in this browser; hidden while the cart is empty. */
function ShopCartLink({market}:{market:MarketCode}){
 const count=cartCount(useShopCart(market));
 if(!count)return null;
 return <a href={"/"+market+"/cart"} className="tap relative grid place-items-center rounded-full border border-border bg-card transition-colors hover:border-primary/40" data-shop-cart-link=""><ShoppingBag className="h-[19px] w-[19px]" aria-hidden="true"/><span className="sr-only">{shopCopy(market).cart+shopCopy(market).listSeparator+shopCopy(market).itemsCount(count)}</span><span aria-hidden="true" className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-2xs font-bold text-primary-foreground">{count}</span></a>;
}
/** The fifth tab is always the cart (its count appears once something is in it). Help lives in the menu and the footer. */
function MobileCart({market,here=false}:{market:MarketCode;here?:boolean}){
 const count=cartCount(useShopCart(market));
 return <a href={"/"+market+"/cart"} aria-current={here?"page":undefined} className={tab+" relative "+(here?"text-primary":"text-muted-foreground hover:text-primary")} data-tab-cart="">
  <span className="relative"><ShoppingBag className="h-5 w-5" aria-hidden="true"/>{count>0&&<span aria-hidden="true" className="absolute -end-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-2xs text-primary-foreground">{count}</span>}</span>{shopCopy(market).cart}{count>0&&<span className="sr-only">{shopCopy(market).listSeparator+shopCopy(market).itemsCount(count)}</span>}</a>;
}
export function StoreHeader({market}:{market:MarketCode}){
 const [menu,setMenu]=useState(false);
 const [searchOpen,setSearchOpen]=useState(false);
 const countrySelector=useRef<HTMLDetailsElement>(null);
 // The tab bar's «الأقسام» opens this menu (with the section list) on whatever page she is: it used to jump to the home page.
 // Opened from there, the keyboard and a screen reader are taken into the menu (it is drawn at the top of the page, far
 // from the tab), and closing it gives the focus back to whatever opened it.
 const menuNav=useRef<HTMLElement>(null),menuButton=useRef<HTMLButtonElement>(null),menuOpener=useRef<HTMLElement|null>(null),menuTakesFocus=useRef(false);
 useEffect(()=>{const handler=()=>{menuOpener.current=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:null;const first=menuNav.current?.querySelector<HTMLElement>("a[href]");if(first)first.focus();else menuTakesFocus.current=true;setMenu(true);};document.addEventListener("yawmiyati:open-menu",handler);return()=>document.removeEventListener("yawmiyati:open-menu",handler);},[]);
 const closeMenu=(giveBack:boolean)=>{setMenu(false);const back=menuOpener.current??menuButton.current;menuOpener.current=null;if(giveBack&&back&&document.contains(back))back.focus();};
 useEffect(()=>{
  // The tab bar's «الأقسام» says whether the menu it opens is open (aria-expanded).
  document.dispatchEvent(new CustomEvent("yawmiyati:menu-state",{detail:{open:menu}}));
  if(!menu){menuTakesFocus.current=false;return;}
  if(menuTakesFocus.current){menuTakesFocus.current=false;menuNav.current?.querySelector<HTMLElement>("a[href]")?.focus();}
  const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!e.defaultPrevented)closeMenu(true);};
  document.addEventListener("keydown",esc);return()=>document.removeEventListener("keydown",esc);
 },[menu]); // eslint-disable-line react-hooks/exhaustive-deps
 const sections=useListedSections(market);
 // The desktop panel of sections: closed by Escape (focus back on its button), by a click outside, and by leaving it with Tab.
 const [panel,setPanel]=useState(false),panelBox=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!panel)return;
  const out=(e:Event)=>{if(panelBox.current&&!panelBox.current.contains(e.target as Node))setPanel(false);};
  const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"){setPanel(false);panelBox.current?.querySelector("button")?.focus();}};
  document.addEventListener("pointerdown",out);document.addEventListener("focusin",out);document.addEventListener("keydown",esc);
  return()=>{document.removeEventListener("pointerdown",out);document.removeEventListener("focusin",out);document.removeEventListener("keydown",esc);};
 },[panel]);
 useEffect(()=>{const handler=()=>setSearchOpen(true);document.addEventListener("yawmiyati:open-search",handler);return()=>document.removeEventListener("yawmiyati:open-search",handler);},[]);
 useEffect(()=>{
  const closeOutside=(event:PointerEvent)=>{
   if(countrySelector.current&&!countrySelector.current.contains(event.target as Node)){
    countrySelector.current.open=false;
   }
  };
  const closeEscape=(event:KeyboardEvent)=>{
   if(event.key==="Escape"&&countrySelector.current?.open){
    event.preventDefault();
    countrySelector.current.open=false;
    countrySelector.current.querySelector("summary")?.focus();
   }
  };
  document.addEventListener("pointerdown",closeOutside);
  document.addEventListener("keydown",closeEscape);
  return()=>{document.removeEventListener("pointerdown",closeOutside);document.removeEventListener("keydown",closeEscape);};
 },[]);
 // Solid header: nothing shows through it. A soft shadow appears once the page has scrolled under it.
 const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{const on=()=>setScrolled(window.scrollY>4);on();window.addEventListener("scroll",on,{passive:true});return()=>window.removeEventListener("scroll",on);},[]);
 const path="/"+market;
 const identity=marketIdentity[market],copy=chromeCopy(market);
 return <><header data-store-header="" data-scrolled={scrolled?"":undefined} className={"sticky top-0 z-50 border-b bg-background transition-shadow duration-200 "+(scrolled?"border-transparent shadow-soft":"border-border/70")}>
  <div className="mx-auto flex min-h-[60px] max-w-7xl items-center gap-2 px-4 max-[359px]:gap-1 max-[359px]:px-3 sm:min-h-[76px] sm:gap-5 sm:px-6 lg:px-8">
   <a href={path} className="ym-wordmark inline-flex min-h-11 shrink-0 items-center" aria-label={copy.homeOf(identity.name)} data-wordmark=""><BrandLogo slot="wide" narrow="symbol" name={copy.brand}/></a>
   <nav aria-label={copy.mainNav} className="ms-5 hidden items-center gap-7 text-sm font-bold lg:flex">
    {sections.length>0?<div ref={panelBox} className="relative"><button type="button" aria-expanded={panel} aria-controls="desk-sections" onClick={()=>setPanel(v=>!v)} data-nav-sections="" className="inline-flex min-h-11 items-center gap-1 transition-colors hover:text-primary">{copy.navSections}<ChevronDown className={"h-4 w-4 transition-transform duration-200 "+(panel?"rotate-180":"")} aria-hidden="true"/></button>
     {panel&&<div id="desk-sections" data-sections-panel="" className="absolute start-0 top-full z-[60] mt-2 w-[44rem] max-w-[calc(100vw-4rem)] rounded-card border border-border bg-card p-4 shadow-lift"><SectionGrid path={path} sections={sections} className="grid-cols-6"/></div>}</div>
    :<a href={path+"#discover"} className="inline-flex min-h-11 items-center transition-colors hover:text-primary">{copy.navSections}</a>}
    {navLinks(copy).map(([title,to])=><a href={path+to} key={to} className="inline-flex min-h-11 items-center transition-colors hover:text-primary">{title}</a>)}
   </nav>
   <div className="ms-auto flex min-w-0 items-center gap-1.5 max-[359px]:gap-1 sm:gap-2">
    <details ref={countrySelector} className="group relative">
     <summary aria-controls="yawmiyati-market-options" data-country-switch="" className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border border-border/90 bg-card px-2.5 py-1.5 sm:gap-2 text-xs font-bold text-foreground shadow-soft transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3.5">
      <span className="sr-only">{copy.countryCurrency(identity.fullName,identity.currencyLong)}</span>
      <Flag code={market} size={20} className="ms-0.5"/>
      <span className="whitespace-nowrap">{identity.name}</span>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-180 max-[359px]:hidden" aria-hidden="true"/>
     </summary>
     <div id="yawmiyati-market-options" className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+6.75rem)] z-[70] mx-auto max-h-[min(70dvh,560px)] w-auto max-w-sm overflow-y-auto overscroll-contain rounded-card border border-border bg-card p-2 shadow-lift [scrollbar-gutter:stable] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:mx-0 sm:max-h-[min(70vh,560px)] sm:w-[290px] sm:max-w-[calc(100vw-32px)] sm:shadow-lift">
      <div className="sticky top-0 z-10 rounded-t-card bg-card px-3 py-2 text-xs font-bold text-muted-foreground">{copy.chooseCountry}</div>
      {countryCodes.map(code=><a key={code} href={"/"+code} onClick={()=>{if(countrySelector.current)countrySelector.current.open=false;}} aria-current={code===market?"page":undefined} className="ym-menu-row">
       <Flag code={code} size={24}/><span className="flex-1">{marketIdentity[code].name}</span><span className="text-xs text-muted-foreground" dir="rtl">{marketIdentity[code].currencyLong}</span>{code===market&&<Check className="h-4 w-4 text-primary" aria-hidden="true"/>}
      </a>)}
      <p className="border-t px-3 py-2 text-2xs leading-5 text-muted-foreground">{copy.countryNote}</p>
     </div>
    </details>
    <OfferCartLink market={market}/><ShopCartLink market={market}/>
    <button type="button" onClick={()=>setSearchOpen(true)} aria-label={copy.openSearch} aria-haspopup="dialog" data-header-search="" className="btn-icon border border-border bg-card hover:border-primary/40 hover:text-primary"><Search className="h-[19px] w-[19px]" aria-hidden="true"/></button>
    <button ref={menuButton} type="button" className={"btn-icon border border-border bg-card hover:border-primary/40 lg:hidden "+(menu?"":"max-md:hidden")} onClick={()=>{if(menu)closeMenu(false);else{menuOpener.current=null;setMenu(true);}}} aria-label={menu?copy.closeMenu:copy.openMenu} aria-expanded={menu} aria-controls="mobile-yawmiyati-menu">{menu?<X className="h-5 w-5" aria-hidden="true"/>:<Menu className="h-5 w-5" aria-hidden="true"/>}</button>
   </div>
  </div>
  {menu&&<nav ref={menuNav} id="mobile-yawmiyati-menu" aria-label={copy.mobileMenu} className="max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain border-t bg-card px-5 py-3 text-sm font-bold lg:hidden">
   {sections.length>0&&<div data-menu-sections=""><p className="pb-2 text-xs font-bold text-muted-foreground">{copy.navSections}</p>
    <SectionGrid path={path} sections={sections} className="grid-cols-4 sm:grid-cols-6" onPick={()=>setMenu(false)}/></div>}
   <div className="mt-2 grid gap-0">{[[copy.navAll,"/search"],[copy.navNew,"/search?sort=newest"],[copy.navOffers,"/offers"],[copy.footerShipping,"/info/shipping-returns"],[copy.footerHelp,"/info/help"]].map(([title,to])=><a key={to} href={path+to} onClick={()=>setMenu(false)} className="flex min-h-12 items-center border-b border-border/50 py-3 last:border-0">{title}</a>)}</div>
  </nav>}
 </header><StoreSearchOverlay market={market} open={searchOpen} onClose={()=>setSearchOpen(false)}/></>;
}
/** `here`: which tab of the phone tab bar is the page she is on (7 Dec 2026: «الرئيسية» was lit on every page). */
export type StoreTab="home"|"sections"|"offers"|"cart";
/** `followed`: the footer leaves the social accounts out, because the page shows them itself (About, thank-you) or because nothing may lead away from the order (cart, order form). */
export function StoreFooter({market,here=null,followed=false}:{market:MarketCode;here?:StoreTab|null;followed?:boolean}){
 const path="/"+market,identity=marketIdentity[market],copy=chromeCopy(market);
 const [menuOpen,setMenuOpen]=useState(false);
 useEffect(()=>{const on=(e:Event)=>setMenuOpen(!!(e as CustomEvent<{open?:boolean}>).detail?.open);document.addEventListener("yawmiyati:menu-state",on);return()=>document.removeEventListener("yawmiyati:menu-state",on);},[]);
 const link="flex min-h-11 items-center hover:text-primary sm:min-h-9";
 const column=(title:string,links:readonly (readonly [string,string])[])=><nav aria-label={title} data-footer-column=""><h2 className="text-sm font-bold text-heading">{title}</h2><ul className="mt-1 text-sm text-muted-foreground sm:mt-2">{links.map(([name,to])=><li key={to}><a href={path+to} className={link}>{name}</a></li>)}</ul></nav>;
 return <><footer className="border-t border-border bg-blush pb-16 text-foreground md:pb-0">
  {/* Four short columns (1 Jan 2027): shop, help, about, follow. On a phone they are an open list, two beside two: nothing to open. */}
  <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-9 lg:px-8">
   <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr] lg:gap-x-8">
    <div className="col-span-2 sm:col-span-4 lg:col-span-1"><a href={path} className="ym-wordmark inline-flex min-h-11 items-center"><BrandLogo slot="wide" name={copy.brand}/></a><p className="mt-1 max-w-sm text-sm leading-7 text-muted-foreground">{marketExperience[market].footerDescription}</p></div>
    {column(copy.footShop,[[copy.footerBySection,"#discover"],[copy.navAll,"/search"],[copy.navNew,"/search?sort=newest"],[copy.footerOffers,"/offers"]])}
    {column(copy.footHelp,[[copy.footerHelp,"/info/help"],[copy.footerShipping,"/info/shipping-returns"]])}
    {column(copy.footAbout,[[copy.footerAbout,"/info/about"],[copy.footerPrivacy,"/info/privacy"],[copy.footerTerms,"/info/terms"]])}
    <div data-footer-follow="" className="min-w-0"><h2 className="text-sm font-bold text-heading">{copy.footFollow}</h2>{!followed&&<SocialButtons market={market} plain className="mt-3" data-footer-social=""/>}<StoreEmail market={market} className="mt-3 text-sm text-muted-foreground"/></div>
   </div>
   {/* The five stores, a flag and the short name each, all in sight (1 Jan 2027: the row scrolled on a phone, so Iraq stood off the screen and its flag was never drawn). */}
   <nav aria-label={copy.chooserStoresLabel} data-footer-stores="" className="mt-5 grid grid-cols-5 gap-1.5 border-t border-foreground/10 pt-4 sm:flex sm:flex-wrap sm:gap-2">{countryCodes.map(code=><a key={code} href={"/"+code} aria-label={copy.storeOf(marketIdentity[code].fullName)} aria-current={market===code?"page":undefined} className={"ym-option min-w-0 text-xs max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:rounded-card max-sm:px-0 max-sm:py-2 "+(market===code?"ym-option-on":"bg-transparent")}><Flag code={code} size={18}/>{marketIdentity[code].name}</a>)}</nav>
  </div>
  <div className="mt-4 border-t border-foreground/10 px-4 py-3 text-center text-xs text-muted-foreground sm:py-5"><SellerLine className="mb-1 leading-6"/>{copy.rights}</div>
 </footer><nav aria-label={copy.quickNav} data-tab-bar="" className="store-mobile-nav fixed inset-x-0 bottom-0 z-[55] grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-bar md:hidden">
  <a href={path} aria-current={here==="home"?"page":undefined} className={tab+(here==="home"?" text-primary":" text-muted-foreground hover:text-primary")}><Home className="h-5 w-5" aria-hidden="true"/>{copy.tabHome}</a>
  <a href={path+"#discover"} onClick={e=>{e.preventDefault();document.dispatchEvent(new CustomEvent("yawmiyati:open-menu"));}} data-tab-sections="" aria-expanded={menuOpen} aria-controls="mobile-yawmiyati-menu" aria-current={here==="sections"?"page":undefined} className={tab+(here==="sections"?" text-primary":" text-muted-foreground hover:text-primary")}><LayoutGrid className="h-5 w-5" aria-hidden="true"/>{copy.tabSections}</a>
  {/* On phones the assistant has no floating bubble: it opens from here as a full-screen sheet. */}
  <button type="button" onClick={()=>openAssistant()} className={tab+" text-muted-foreground hover:text-primary"} data-tab-ask=""><PlacePicture id="help-button" sizes="32px" className="-mb-0.5 -mt-2.5 h-8 w-8 rounded-full bg-blush object-cover object-top ring-1 ring-border"><MessageCircle className="h-5 w-5" aria-hidden="true"/></PlacePicture>{copy.tabAsk}</button>
  <a href={path+"/offers"} aria-current={here==="offers"?"page":undefined} data-tab-offers="" className={tab+(here==="offers"?" text-primary":" text-muted-foreground hover:text-primary")}><Tag className="h-5 w-5" aria-hidden="true"/>{copy.navOffers}</a>
  <MobileCart market={market} here={here==="cart"}/>
 </nav>
 {/* One assistant per page, wherever the tab bar is (its «اسأل» opens it). The order page has neither. */}
 <ShoppingAssistant market={market} products={[]}/></>;
}
/** The strip above the header: what delivery costs, from what amount it is free, how the shopper pays. One for every frame; the amount is in the first HTML (__root.tsx). */
export function TopStrip({market}:{market:MarketCode}){
 // One line, two facts, at every width (measured at 320 px: the longest, Iraq, leaves room).
 const strip=topStrip(market,useStoreOffers(market).free_delivery?.threshold_minor??null);
 return <><div className="overflow-hidden whitespace-nowrap bg-primary px-2 py-1.5 text-center text-2xs font-bold leading-4 text-primary-foreground sm:py-2 sm:text-xs" data-top-strip="">{strip}</div><div className="ym-awning" aria-hidden="true"/></>;
}
/** `focused` drops the footer and mobile bottom nav so checkout has one job: finishing the order. */
export function StoreFrame({market,children,focused=false,here=null,followed=false}:{market:MarketCode;children:ReactNode;focused?:boolean;here?:StoreTab|null;followed?:boolean}){
 useEffect(watchTyped,[]);// what she typed in an order form never outlives its two hours (typed-form.ts)
 return <div dir="rtl" data-yawmiyati-market={market} className="min-h-screen overflow-x-clip bg-background text-foreground">
  <a href="#main-content" className="skip-link">{chromeCopy(market).skip}</a>
  <TopStrip market={market}/>
  <StoreHeader market={market}/>{/* Space is kept by the server for a visitor outside this country (visitor-country.ts), so the notice does not push the page. */}<div className={COUNTRY_SLOT_CLASS}><Suspense fallback={null}><CountryNotice market={market}/></Suspense></div><main id="main-content">{children}</main>
  {/* The order page ends quietly: the form itself already says how she pays and that a call confirms the order (said once). */}
  {focused?<p className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">{chromeCopy(market).rights}</p>:<StoreFooter market={market} here={here} followed={followed}/>}
 </div>;
}
