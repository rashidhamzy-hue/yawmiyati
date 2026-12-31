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
import {ChevronDown,Home,LayoutGrid,Menu,MessageCircle,Search,ShoppingBag,X} from "lucide-react";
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
const navLinks=(c:ChromeCopy)=>[[c.navSections,"#discover"],[c.navAll,"/search"],[c.navOffers,"/offers"],[c.navFaq,"#questions"]] as const;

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
   <nav aria-label={copy.mainNav} className="ms-5 hidden items-center gap-7 text-sm font-bold lg:flex">{navLinks(copy).map(([title,hash])=><a href={path+(hash.startsWith("/")?hash:hash)} key={hash} className="inline-flex min-h-11 items-center transition-colors hover:text-primary">{title}</a>)}</nav>
   <div className="ms-auto flex min-w-0 items-center gap-1.5 max-[359px]:gap-1 sm:gap-2">
    <details ref={countrySelector} className="group relative">
     <summary aria-controls="yawmiyati-market-options" data-country-switch="" className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border border-border/90 bg-card px-2.5 py-1.5 sm:gap-2 text-xs font-bold text-foreground shadow-soft transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3.5">
      <span className="sr-only">{copy.countryCurrency(identity.fullName,identity.currencyLong)}</span>
      <Flag code={market} size={20} className="ms-0.5"/>
      <span className="whitespace-nowrap">{identity.name}</span>
      {/* The currency sits in the chip from 480 px up; on a phone the menu itself lists country and currency. */}
      <span className="hidden h-4 w-px bg-border min-[480px]:block"/>
      <span className="hidden whitespace-nowrap text-2xs font-extrabold text-primary min-[480px]:inline" dir="rtl">{identity.currencyLabel}</span>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-180 max-[359px]:hidden" aria-hidden="true"/>
     </summary>
     <div id="yawmiyati-market-options" className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+6.75rem)] z-[70] mx-auto max-h-[min(70dvh,560px)] w-auto max-w-sm overflow-y-auto overscroll-contain rounded-card border border-border bg-card p-2 shadow-lift [scrollbar-gutter:stable] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:mx-0 sm:max-h-[min(70vh,560px)] sm:w-[290px] sm:max-w-[calc(100vw-32px)] sm:shadow-lift">
      <div className="sticky top-0 z-10 rounded-t-card bg-card px-3 py-2 text-xs font-bold text-muted-foreground">{copy.chooseCountry}</div>
      {countryCodes.map(code=><a key={code} href={"/"+code} onClick={()=>{if(countrySelector.current)countrySelector.current.open=false;}} aria-current={code===market?"page":undefined} className="ym-menu-row">
       <Flag code={code} size={24}/><span className="flex-1">{marketIdentity[code].name}</span><span className="text-xs text-muted-foreground" dir="rtl">{marketIdentity[code].currencyLong}</span>
      </a>)}
      <p className="border-t px-3 py-2 text-2xs leading-5 text-muted-foreground">{copy.countryNote}</p>
     </div>
    </details>
    <OfferCartLink market={market}/><ShopCartLink market={market}/>
    <button type="button" onClick={()=>setSearchOpen(true)} aria-label={copy.openSearch} aria-haspopup="dialog" className="btn-icon hidden min-[480px]:grid border border-border bg-card hover:border-primary/40 hover:text-primary"><Search className="h-[19px] w-[19px]" aria-hidden="true"/></button>
    <button ref={menuButton} type="button" className="btn-icon border border-border bg-card hover:border-primary/40 lg:hidden" onClick={()=>{if(menu)closeMenu(false);else{menuOpener.current=null;setMenu(true);}}} aria-label={menu?copy.closeMenu:copy.openMenu} aria-expanded={menu} aria-controls="mobile-yawmiyati-menu">{menu?<X className="h-5 w-5" aria-hidden="true"/>:<Menu className="h-5 w-5" aria-hidden="true"/>}</button>
   </div>
  </div>
  {menu&&<nav ref={menuNav} id="mobile-yawmiyati-menu" aria-label={copy.mobileMenu} className="max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain border-t bg-card px-5 py-3 text-sm font-bold lg:hidden">
   {sections.length>0&&<div data-menu-sections=""><p className="pb-2 text-xs font-bold text-muted-foreground">{copy.navSections}</p>
    <ul className="grid grid-cols-2 gap-2">{sections.map(c=><li key={c.slug}><a href={path+"/c/"+c.slug} onClick={()=>setMenu(false)} className="flex min-h-12 items-center rounded-card border border-border/70 bg-background px-3 py-2 leading-5 hover:border-primary/40">{c.name}</a></li>)}</ul></div>}
   <div className="mt-2 grid gap-0">{[[copy.navAll,"/search"],[copy.navOffers,"/offers"],[copy.footerShipping,"/info/shipping-returns"],[copy.footerHelp,"/info/help"]].map(([title,to])=><a key={to} href={path+to} onClick={()=>setMenu(false)} className="flex min-h-12 items-center border-b border-border/50 py-3 last:border-0">{title}</a>)}</div>
  </nav>}
 </header><StoreSearchOverlay market={market} open={searchOpen} onClose={()=>setSearchOpen(false)}/></>;
}
/** A footer link group. On phones a native accordion, closed until she opens it; from 640 px a plain, always-open column
    (`.ym-foot-group` in styles.css shows the links there; the effect does the same for browsers without `::details-content`
    and takes the heading out of the tab order, where it has nothing to open). Every link is in the HTML either way. */
function FooterGroup({title,children}:{title:string;children:ReactNode}){
 const ref=useRef<HTMLDetailsElement>(null);
 const [wide,setWide]=useState(false);
 useEffect(()=>{
  const mq=typeof window.matchMedia==="function"?window.matchMedia("(min-width: 640px)"):null;
  if(!mq)return;
  const sync=()=>{setWide(mq.matches);if(mq.matches&&ref.current)ref.current.open=true;};
  sync();mq.addEventListener?.("change",sync);
  return()=>mq.removeEventListener?.("change",sync);
 },[]);
 return <details ref={ref} data-footer-group="" className="ym-foot-group group border-t border-foreground/10 sm:border-0">
  <summary tabIndex={wide?-1:undefined} onClick={e=>{if(wide)e.preventDefault();}} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 marker:hidden sm:pointer-events-none sm:min-h-0 sm:cursor-default"><h2 className="font-bold">{title}</h2><ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180 sm:hidden" aria-hidden="true"/></summary>
  <div className="grid grid-cols-2 gap-x-4 pb-2 text-sm text-muted-foreground sm:mt-4 sm:grid-cols-1 sm:gap-3 sm:pb-0 [&>a]:flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:block sm:[&>a]:min-h-0">{children}</div>
 </details>;
}
/** `here`: which tab of the phone tab bar is the page she is on (7 Dec 2026: «الرئيسية» was lit on every page). */
export type StoreTab="home"|"sections"|"cart";
/** `followed`: the footer leaves the social accounts out, because the page shows them itself (About, thank-you) or because nothing may lead away from the order (cart, order form). */
export function StoreFooter({market,here=null,followed=false}:{market:MarketCode;here?:StoreTab|null;followed?:boolean}){
 const path="/"+market,identity=marketIdentity[market],copy=chromeCopy(market);
 const [menuOpen,setMenuOpen]=useState(false);
 useEffect(()=>{const on=(e:Event)=>setMenuOpen(!!(e as CustomEvent<{open?:boolean}>).detail?.open);document.addEventListener("yawmiyati:menu-state",on);return()=>document.removeEventListener("yawmiyati:menu-state",on);},[]);
 return <><footer className="border-t border-border bg-blush pb-16 text-foreground md:pb-0">
  {/* Phones (25 Dec 2026: the footer was 705 px of a 844 px screen): the name and the country on one row, the two link
      groups as closed accordions, the five stores on one row. From 640 px the columns are as before. */}
  <div className="mx-auto grid max-w-7xl px-4 pb-1 pt-5 sm:grid-cols-[1.3fr_1fr_1fr] sm:gap-6 sm:px-6 sm:py-9 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
   <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-3 sm:block sm:pb-0"><a href={path} className="ym-wordmark inline-flex min-h-11 items-center sm:inline"><BrandLogo slot="wide" name={copy.brand}/></a><p className="order-last basis-full text-sm leading-6 text-muted-foreground sm:mt-4 sm:max-w-xs sm:leading-8">{marketExperience[market].footerDescription}</p><p className="inline-flex items-center gap-2 rounded-full border border-foreground/15 px-3 py-2 text-xs text-muted-foreground sm:mt-4">{identity.fullName} <span className="text-border" aria-hidden="true">|</span> {identity.currencyLabel}</p></div>
   <nav aria-label={copy.footerLinks}><FooterGroup title={copy.footerDiscover}><a href={path+"#discover"} className="hover:text-primary">{copy.footerBySection}</a><a href={path+"/search"} className="hover:text-primary">{copy.navAll}</a><a href={path+"/offers"} className="hover:text-primary">{copy.footerOffers}</a><a href={path+"/info/help"} className="hover:text-primary">{copy.footerHelp}</a></FooterGroup></nav>
   <nav aria-label={copy.footerPolicies}><FooterGroup title={copy.footerInfo}><a href={path+"/info/about"} className="hover:text-primary">{copy.footerAbout}</a><a href={path+"/info/shipping-returns"} className="hover:text-primary">{copy.footerShipping}</a><a href={path+"/info/privacy"} className="hover:text-primary">{copy.footerPrivacy}</a><a href={path+"/info/terms"} className="hover:text-primary">{copy.footerTerms}</a></FooterGroup><div data-footer-stores="" className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0 border-t border-foreground/10 min-[400px]:justify-start min-[400px]:gap-x-4 sm:mt-5 sm:border-0">{countryCodes.map(code=><a key={code} href={"/"+code} aria-label={copy.storeOf(marketIdentity[code].fullName)} aria-current={market===code?"page":undefined} className={"inline-flex min-h-11 min-w-11 items-center justify-center text-sm transition-colors hover:text-primary focus-visible:outline-offset-2 sm:min-w-0 "+(market===code?"font-bold text-primary underline underline-offset-8":"text-muted-foreground")}>{marketIdentity[code].name}</a>)}</div></nav>
  </div>
  {/* The store's accounts and its address (brand.ts). The thank-you, About and country pages show the accounts themselves. */}
  <div className="flex flex-col items-center gap-1 border-t border-foreground/10 px-4 pb-1 pt-4">{!followed&&<SocialButtons market={market} data-footer-social=""/>}<StoreEmail market={market} className="justify-center text-sm text-muted-foreground"/></div>
  <div className="border-t border-foreground/10 px-4 py-3 text-center text-xs text-muted-foreground sm:py-5"><SellerLine className="mb-1 leading-6"/>{copy.rights}</div>
 </footer><nav aria-label={copy.quickNav} data-tab-bar="" className="store-mobile-nav fixed inset-x-0 bottom-0 z-[55] grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-bar md:hidden">
  <a href={path} aria-current={here==="home"?"page":undefined} className={tab+(here==="home"?" text-primary":" text-muted-foreground hover:text-primary")}><Home className="h-5 w-5" aria-hidden="true"/>{copy.tabHome}</a>
  <a href={path+"#discover"} onClick={e=>{e.preventDefault();document.dispatchEvent(new CustomEvent("yawmiyati:open-menu"));}} data-tab-sections="" aria-expanded={menuOpen} aria-controls="mobile-yawmiyati-menu" aria-current={here==="sections"?"page":undefined} className={tab+(here==="sections"?" text-primary":" text-muted-foreground hover:text-primary")}><LayoutGrid className="h-5 w-5" aria-hidden="true"/>{copy.tabSections}</a>
  <button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className={tab+" text-muted-foreground hover:text-primary"}><Search className="h-5 w-5" aria-hidden="true"/>{copy.tabSearch}</button>
  {/* On phones the assistant has no floating bubble: it opens from here as a full-screen sheet. */}
  <button type="button" onClick={()=>openAssistant()} className={tab+" text-muted-foreground hover:text-primary"} data-tab-ask=""><PlacePicture id="help-button" sizes="32px" className="-mb-0.5 -mt-2.5 h-8 w-8 rounded-full bg-blush object-cover object-top ring-1 ring-border"><MessageCircle className="h-5 w-5" aria-hidden="true"/></PlacePicture>{copy.tabAsk}</button>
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
