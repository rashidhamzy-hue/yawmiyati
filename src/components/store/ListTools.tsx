import {ArrowDownUp,Check,ChevronDown,LayoutGrid,SlidersHorizontal,Tag,X} from "lucide-react";
import {useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type ReactNode} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {LIST_SORTS,type ListSort} from "@/lib/store/store-order";
import {sectionTileImage,type StoreSection} from "@/lib/store/sections";
import {PlacePicture} from "./PlacePicture";

/**
 * The tools above every list of products (session M4, 1 Jan 2027): one way to sort and one way to narrow a list, the same
 * on "all products" and on a section's page. No native select: on a phone a choice opens as a sheet that slides up from
 * the bottom, from 640 px as a small menu under its button (`.ym-pop` in styles.css). The word that also means a clearance
 * sale is written nowhere here: a control is named by what it does («السعر», «العروض فقط», «القسم»).
 */
export function Pop({open,onClose,title,closeLabel,children,end=false}:{open:boolean;onClose:()=>void;title:string;closeLabel:string;children:ReactNode;/** Opens toward the end side (a control at the end of its row). */end?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open)return;
  const el=ref.current,before=document.activeElement instanceof HTMLElement?document.activeElement:null;
  (el?.querySelector<HTMLElement>("[data-pop-first]")??el?.querySelector<HTMLElement>("button,input,a[href]"))?.focus();
  const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){e.preventDefault();onClose();return;}
   if(e.key!=="Tab"||!el)return;
   const stops=[...el.querySelectorAll<HTMLElement>("button:not([disabled]),input,a[href]")],first=stops[0],last=stops[stops.length-1];
   if(!first||!last)return;
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  };
  document.addEventListener("keydown",key);
  // On a phone the sheet covers the lower part of the page: the page behind it does not scroll.
  const phone=typeof window.matchMedia==="function"&&window.matchMedia("(max-width: 639px)").matches,was=document.body.style.overflow;
  if(phone)document.body.style.overflow="hidden";
  return()=>{document.removeEventListener("keydown",key);if(phone)document.body.style.overflow=was;if(before&&document.contains(before))before.focus();};
 },[open]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!open)return null;
 return <><div className="ym-pop-veil" onClick={onClose} aria-hidden="true"/>
  <div ref={ref} role="dialog" aria-modal="true" aria-label={title} data-pop="" className={"ym-pop "+(end?"ym-pop-end":"")}>
   <span className="ym-pop-handle" aria-hidden="true"/>
   <div className="flex items-center justify-between gap-3 pb-1 sm:hidden"><h2 className="ym-h3">{title}</h2><button type="button" onClick={onClose} aria-label={closeLabel} className="btn-icon -me-2"><X className="h-5 w-5" aria-hidden="true"/></button></div>
   {children}
  </div></>;
}
/** Up and down move between the choices of a group, as in any list of radio buttons. */
const arrows=(e:ReactKeyboardEvent<HTMLElement>)=>{
 if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
 const all=[...e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")],at=all.indexOf(document.activeElement as HTMLElement);
 if(at<0)return;
 e.preventDefault();all[(at+(e.key==="ArrowDown"?1:all.length-1))%all.length]?.focus();
};
/** One big choice of a sheet: the chosen one is marked by a tick and by aria-checked. */
function Pick({on,onClick,children,...rest}:{on:boolean;onClick:()=>void;children:ReactNode}&Record<`data-${string}`,string>){
 return <button type="button" role="radio" aria-checked={on} onClick={onClick} {...(on?{"data-pop-first":""}:{})} {...rest} className="ym-pick"><span className="min-w-0 flex-1 text-start">{children}</span><Check className={"h-5 w-5 shrink-0 text-primary "+(on?"":"invisible")} aria-hidden="true"/></button>;
}
/** «الترتيب»: four choices, the first is the default. `bestLabel`: the search page names its own first order. */
export function SortPicker({market,value,onChange}:{market:MarketCode;value:ListSort;onChange:(s:ListSort)=>void}){
 const [open,setOpen]=useState(false),c=shopCopy(market);
 const names:Record<ListSort,string>={best:c.sortBest,newest:c.sortNewest,low:c.sortLow,high:c.sortHigh};
 return <div className="relative min-w-0 flex-1 sm:flex-none" data-sort="" data-sort-value={value}>
  <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={c.sortLabel+c.listSeparator+names[value]} onClick={()=>setOpen(v=>!v)} className="ym-tool w-full sm:w-auto" data-sort-open="">
   <ArrowDownUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 truncate">{names[value]}</span>
   <span className="ym-tool-arrow ms-auto" aria-hidden="true"><ChevronDown className={"h-4 w-4 transition-transform duration-200 "+(open?"rotate-180":"")}/></span>
  </button>
  <Pop open={open} onClose={()=>setOpen(false)} title={c.sortTitle} closeLabel={c.closeSheet}>
   <div role="radiogroup" aria-label={c.sortLabel} onKeyDown={arrows} className="grid gap-1.5 py-1">
    {LIST_SORTS.map(s=><Pick key={s} on={value===s} data-sort-choice={s} onClick={()=>{onChange(s);setOpen(false);}}>{names[s]}</Pick>)}
   </div>
  </Pop>
 </div>;
}
export type PriceFilter={min:string;max:string;setMin:(v:string)=>void;setMax:(v:string)=>void;invalid:boolean;currency:string};
export type OffersFilter={on:boolean;toggle:()=>void;count?:number};
export type GroupFilter={value:string;onChange:(id:string)=>void;options:readonly {id:string;label:string;count?:number}[]};
function PriceFields({market,price}:{market:MarketCode;price:PriceFilter}){
 const c=shopCopy(market);
 return <div data-price-range=""><div className="grid grid-cols-2 gap-2">
   <label className="block text-xs font-semibold text-muted-foreground">{c.priceFrom}<input inputMode="decimal" data-price-min="" data-pop-first="" value={price.min} onChange={e=>price.setMin(e.target.value)} placeholder="0" className="field mt-1 min-w-0 text-base text-foreground"/></label>
   <label className="block text-xs font-semibold text-muted-foreground">{c.priceTo}<input inputMode="decimal" data-price-max="" value={price.max} onChange={e=>price.setMax(e.target.value)} placeholder={price.currency} className="field mt-1 min-w-0 text-base text-foreground"/></label>
  </div>
  {price.invalid&&<p role="alert" className="mt-2 text-xs text-destructive">{c.priceRangeError}</p>}
 </div>;
}
/**
 * «السعر», «العروض فقط» and, where the page gives one, «القسم». From 640 px they are chips in the row; on a phone one small
 * sliders button opens them all in one sheet, and what is switched on stands under the row as chips that one tap takes away.
 */
export function FilterTools({market,price,offers,group,onClear}:{market:MarketCode;price:PriceFilter;offers?:OffersFilter|null;group?:GroupFilter|null;onClear:()=>void}){
 const c=shopCopy(market),[open,setOpen]=useState<""|"all"|"price"|"group">("");
 const priceOn=!!(price.min||price.max),groupOn=!!group&&group.value!==(group.options[0]?.id??""),chosen=group?.options.find(o=>o.id===group.value);
 const priceSays=priceOn?c.priceChosen(price.min,price.max):c.chipPrice;
 const active=(priceOn?1:0)+(offers?.on?1:0)+(groupOn?1:0);
 const groupList=group&&<div role="radiogroup" aria-label={c.chipSection} onKeyDown={arrows} className="grid gap-1.5">{group.options.map(o=><Pick key={o.id} on={group.value===o.id} data-group-choice={o.id||"all"} onClick={()=>{group.onChange(o.id);if(open==="group")setOpen("");}}>{o.label}{o.count!==undefined&&<span className="ms-2 text-xs font-medium text-muted-foreground">{o.count}</span>}</Pick>)}</div>;
 const offerChip=offers&&<button type="button" data-filter-offer="" aria-pressed={offers.on} onClick={offers.toggle} className={"ym-option "+(offers.on?"ym-option-on":"")}><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{c.chipOffers}{offers.count!==undefined&&<span className="text-xs font-medium text-muted-foreground">{offers.count}</span>}</button>;
 return <>
  {/* Phone: one button for everything that narrows the list. Its name says what it does, without the word for a sale. */}
  <div className="relative sm:hidden"><button type="button" data-filter-toggle="" aria-haspopup="dialog" aria-expanded={open==="all"} aria-label={active?c.narrowOn(active):c.narrow} onClick={()=>setOpen(v=>v==="all"?"":"all")} className="ym-tool relative justify-center px-0 min-w-11"><SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true"/>{active>0&&<span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-2xs font-bold text-primary-foreground" aria-hidden="true">{active}</span>}</button>
   <Pop open={open==="all"} onClose={()=>setOpen("")} title={c.narrow} closeLabel={c.closeSheet}>
    <div className="space-y-5 pb-1 pt-2">
     <section aria-label={c.chipPrice}><h3 className="mb-2 font-sans text-sm font-bold">{c.chipPrice}</h3><PriceFields market={market} price={price}/></section>
     {offerChip&&<section aria-label={c.chipOffers}>{offerChip}</section>}
     {group&&<section aria-label={c.chipSection}><h3 className="mb-2 font-sans text-sm font-bold">{c.chipSection}</h3>{groupList}</section>}
     <div className="flex items-center justify-between gap-3 border-t border-border pt-3"><button type="button" onClick={onClear} disabled={!active} className="btn-link" data-clear-filters="">{c.clearAll}</button><button type="button" onClick={()=>setOpen("")} className="btn-outline btn-compact" data-pop-done="">{c.showResults}</button></div>
    </div>
   </Pop>
  </div>
  {/* From 640 px: the chips themselves. */}
  <div className="hidden items-center gap-2 sm:flex" data-filter-chips="">
   <div className="relative"><button type="button" data-chip-price="" aria-haspopup="dialog" aria-expanded={open==="price"} onClick={()=>setOpen(v=>v==="price"?"":"price")} className={"ym-option "+(priceOn?"ym-option-on":"")}>{priceSays}<ChevronDown className={"h-4 w-4 transition-transform duration-200 "+(open==="price"?"rotate-180":"")} aria-hidden="true"/></button>
    <Pop open={open==="price"} onClose={()=>setOpen("")} title={c.chipPrice} closeLabel={c.closeSheet}><div className="p-1.5"><PriceFields market={market} price={price}/></div></Pop></div>
   {offerChip}
   {group&&<div className="relative"><button type="button" data-chip-group="" aria-haspopup="dialog" aria-expanded={open==="group"} onClick={()=>setOpen(v=>v==="group"?"":"group")} className={"ym-option "+(groupOn?"ym-option-on":"")}>{groupOn&&chosen?c.sectionChosen(chosen.label):c.chipSection}<ChevronDown className={"h-4 w-4 transition-transform duration-200 "+(open==="group"?"rotate-180":"")} aria-hidden="true"/></button>
    <Pop open={open==="group"} onClose={()=>setOpen("")} title={c.chipSection} closeLabel={c.closeSheet}>{groupList}</Pop></div>}
   {active>0&&<button type="button" onClick={onClear} className="btn-link px-2" data-clear-filters="">{c.clearAll}</button>}
  </div>
 </>;
}
/** Phone only: what is switched on, each taken away by one tap. (From 640 px the chips in the row show it themselves.) */
export function ActiveFilters({market,price,offers,group,onClear}:{market:MarketCode;price:PriceFilter;offers?:OffersFilter|null;group?:GroupFilter|null;onClear:()=>void}){
 const c=shopCopy(market),chosen=group?.options.find(o=>o.id===group.value),first=group?.options[0]?.id??"";
 const items:{key:string;label:string;off:()=>void}[]=[];
 if(price.min||price.max)items.push({key:"price",label:c.priceChosen(price.min,price.max),off:()=>{price.setMin("");price.setMax("");}});
 if(offers?.on)items.push({key:"offers",label:c.chipOffers,off:offers.toggle});
 if(group&&chosen&&group.value!==first)items.push({key:"group",label:chosen.label,off:()=>group.onChange(first)});
 if(!items.length)return null;
 return <div className="flex flex-wrap items-center gap-2 sm:hidden" data-active-filters="">
  {items.map(x=><button key={x.key} type="button" onClick={x.off} aria-label={c.removeChoice(x.label)} data-active-filter={x.key} className="ym-option ym-option-on min-h-11 gap-1.5 ps-3.5 pe-2.5 text-xs">{x.label}<X className="h-4 w-4" aria-hidden="true"/></button>)}
  {items.length>1&&<button type="button" onClick={onClear} className="btn-link px-1 text-xs">{c.clearAll}</button>}
 </div>;
}
/** The sections as one tidy row that scrolls sideways: a small round picture and the name. `value` "" is "all sections". */
export function SectionChips({market,sections,value,onChange,allLabel,label}:{market:MarketCode;sections:readonly StoreSection[];value:string;onChange:(slug:string)=>void;allLabel:string;label:string}){
 void market;
 return <nav aria-label={label} data-section-chips="" className="ym-scroller ym-chip-row -mx-4 px-4 sm:mx-0 sm:px-0">
  <button type="button" aria-pressed={value===""} onClick={()=>onChange("")} data-section-chip="all" className={"ym-picture-chip "+(value===""?"ym-picture-chip-on":"")}><span className="ym-picture-chip-dot bg-blush text-primary"><LayoutGrid className="h-4 w-4" aria-hidden="true"/></span>{allLabel}</button>
  {sections.map(s=><button key={s.slug} type="button" aria-pressed={value===s.slug} onClick={()=>onChange(s.slug)} data-section-chip={s.slug} className={"ym-picture-chip "+(value===s.slug?"ym-picture-chip-on":"")}>
   <span className="ym-picture-chip-dot bg-surface"><PlacePicture id={`section-${s.slug}`} sizes="36px" className="h-full w-full object-contain p-0.5">{(t=><img src={t.src} srcSet={t.srcSet} sizes="36px" alt="" width={36} height={36} loading="lazy" decoding="async" className="h-full w-full object-cover"/>)(sectionTileImage(s))}</PlacePicture></span>{s.name}</button>)}
 </nav>;
}
