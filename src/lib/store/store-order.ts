import {markets,type MarketCode} from "./markets";
import {isOpenedCategory,isPlainThing} from "./opened-categories";
import type {PublicListing} from "./public-catalog";
import {offSeasonKinds,seasonKinds,type SeasonKind} from "./season";
import {headWord,subSectionOf} from "./sub-sections";
import {sameness} from "./recommendations";
/**
 * THE ORDER OF A PRODUCT LIST (owner, 1 Jan 2027, session M5; docs/handoff/PRODUCT-ORDER.md). One function for every list that is not a search answer and
 * not sorted by the shopper: all products, a section, the offers, and through `homeOrder` the home page.
 *
 *   1. The database works out one rank per store every night (`rank`, 1 = first) and marks the products good enough to greet a visitor (`lead`: a good
 *      picture, enough stock, a price inside its limits). Why, and every figure behind it, stays there. Never a sales claim: nothing here says "most ordered".
 *   2. The first twelve places are arranged from the marked products, not only sorted: `arrange` below.
 *   3. The places up to forty-eight (two pages of a list, four screens) are spread: by rank, but no screen of twelve is full of one kind of thing
 *      (`spread` below; owner, 1 Jan 2027, session M7: places 13 to 24 of Saudi Arabia were lanterns and tents).
 *   4. Everything else follows by rank; a product the store never puts in front (`not_featured`) comes last.
 *
 * A catalogue without any mark (before the first rebuild, and in older fixtures) stands by rank alone, as until then. Products that tie keep the order
 * they came in, so a page never reshuffles between two visits.
 */
export const FIRST_SCREEN=12;
/** How many of one sub-section, and on a page of the whole store of one section, stand among the first twelve. */
export const MAX_SAME_USE=2,MAX_SAME_SECTION=3,MIN_OFFERS=3;
/** How far down a list is spread, and how many of one use stand in it, once the store has enough different things. */
export const SPREAD=48,MAX_SPREAD_USE=4;
/** Two rows on a phone, one on a computer: the same kind of picture, white ground or a room. */
const GROUPS:readonly number[]=[4,4,4];
/** The home page's first shelf opens with one wide card; the tiles beside it come in fours. */
export const HOME_GROUPS:readonly number[]=[1,4,3,4];
export type OrderOptions={/** The section whose page this is: its own things may lead it, whatever they are. */section?:string;now?:number;groups?:readonly number[]};

const MARKET_OF=new Map<string,MarketCode>((Object.keys(markets) as MarketCode[]).map(m=>[markets[m].currency,m]));
export const marketOf=(rows:readonly {currency:string}[]):MarketCode=>MARKET_OF.get(rows[0]?.currency??"")??"sa";
/** What an answer kept for a catalogue depends on besides the catalogue: the Worker keeps one across the turn of a season. */
export const seasonKey=(rows:readonly PublicListing[],now:number=Date.now()):string=>offSeasonKinds(marketOf(rows),now).join();

const byRank=(rows:readonly PublicListing[]):PublicListing[]=>
 rows.map((row,i)=>({row,i})).sort((a,b)=>(a.row.not_featured?1:0)-(b.row.not_featured?1:0)||(a.row.rank??1e9)-(b.row.rank??1e9)||a.i-b.i).map(x=>x.row);
/** A card with an offer label: today's price, a quantity price, a ready set. */
const labelled=(r:PublicListing)=>!!r.sale||!!r.offer||r.kind==="bundle";
type Card={row:PublicListing;use:string;head:string;section:string;price:number;ramadan:boolean;plain:boolean};
/** Two spellings of one thing: «علبة هدايا» and «علبة هدية». */
const ONE_WORD:Readonly<Record<string,string>>={"هدايا":"هديه"};
const cardOf=(row:PublicListing,section?:string):Card=>{
 const cat=section??row.approved_category_slugs?.[0]??"",found=headWord(row.title),head=ONE_WORD[found]??found,sub=cat?subSectionOf(row.title,cat):null;
 return {row,head,section:cat,use:cat+"/"+(sub??"word:"+head),price:Number(row.price_minor),ramadan:seasonKinds(row.title).includes("ramadan"),plain:section!=="tools"&&isPlainThing(row)};
};
/** What may be given up, one after the other, when a list cannot fill its first screen. Two look-alikes side by side are the last thing allowed. */
type Rules={heads:boolean;prices:boolean;ground:boolean;sections:boolean;use:number;offer:boolean};
const STEPS:readonly Rules[]=[
 {heads:true,prices:true,ground:true,sections:true,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:true,ground:true,sections:true,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:false,ground:true,sections:true,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:true,ground:false,sections:true,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:false,ground:false,sections:true,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:false,ground:false,sections:false,use:MAX_SAME_USE,offer:true},
 {heads:false,prices:false,ground:false,sections:false,use:MAX_SAME_USE,offer:false},
 {heads:false,prices:false,ground:false,sections:false,use:3,offer:false},
 {heads:false,prices:false,ground:false,sections:false,use:4,offer:false},
 {heads:false,prices:false,ground:false,sections:false,use:FIRST_SCREEN,offer:false},
];
/**
 * The first screen, arranged from `may` (marked products, best rank first): at most two of one use, never two look-alikes, low and high prices in
 * every group, the pictures of a group on the same kind of ground, and a card with an offer label in every group while the store has them.
 * The owner's own choices come first, as she placed them; in the weeks of Ramadan its products come next.
 */
function arrange(may:readonly Card[],groups:readonly number[],wholeStore:boolean):PublicListing[]{
 const out:Card[]=[],left=new Set(may);
 const sorted=may.slice(0,60).map(c=>c.price).sort((a,b)=>a-b),middle=sorted[sorted.length>>1]??0;
 // As many cards with an offer label as the store has, up to three: one in each group, so they never stand in a heap.
 let owed=Math.min(MIN_OFFERS,may.filter(c=>labelled(c.row)).length);
 const count=(list:readonly Card[],is:(c:Card)=>boolean)=>{let n=0;for(const c of list)if(is(c))n++;return n;};
 const group=(size:number,rules:Rules,ground:string|null):Card[]=>{
  const got:Card[]=[];
  const fits=(c:Card,last:boolean)=>{
   const shown=(is:(x:Card)=>boolean)=>count(out,is)+count(got,is);
   if(shown(x=>x.use===c.use)>=rules.use)return false;
   if(c.plain&&!wholeStore&&shown(x=>x.plain)>=1)return false;
   if(rules.sections&&wholeStore&&shown(x=>x.section===c.section)>=MAX_SAME_SECTION)return false;
   if(rules.heads&&shown(x=>x.head===c.head)>0)return false;
   if(rules.ground&&ground&&c.row.lead!==ground&&!c.ramadan)return false;
   if(rules.prices&&size>1){const low=c.price<=middle;if(count(got,x=>(x.price<=middle)===low)>=size-1)return false;}
   if(rules.offer&&owed>0&&last&&size>2&&!labelled(c.row)&&!got.some(x=>labelled(x.row)))return false;
   return !(out.some(x=>sameness(x.row.title,c.row.title)>=0.5)||got.some(x=>sameness(x.row.title,c.row.title)>=0.5));
  };
  while(got.length<size){let hit:Card|undefined;for(const c of left)if(!got.includes(c)&&fits(c,got.length===size-1)){hit=c;break;}if(!hit)break;got.push(hit);}
  return got;
 };
 // The owner's own order, before any rule.
 for(const c of may)if(c.row.lead==="first"&&out.length<FIRST_SCREEN){out.push(c);left.delete(c);if(labelled(c.row))owed--;}
 let skip=out.length;
 for(const full of groups){
  const size=full-Math.min(skip,full);skip-=full-size;
  if(size<=0)continue;
  let best:Card[]=[];
  for(const rules of STEPS){
   const first=[...left].find(c=>c.row.lead!=="first")?.row.lead??"white",grounds=rules.ground?[first,first==="white"?"scene":"white"]:[null];
   for(const g of grounds){const got=group(size,rules,g);if(got.length>best.length)best=got;if(best.length===size)break;}
   if(best.length===size||best.length===left.size)break;
  }
  for(const c of best){out.push(c);left.delete(c);if(labelled(c.row))owed--;}
 }
 return out.map(c=>c.row);
}
/** What is given up, one after the other, for a place after the first screen: [of one use in the screen, of one use so far, of one section in the screen, look-alikes kept apart]. */
const SPREAD_STEPS:readonly (readonly [number,number,number,boolean])[]=[[1,MAX_SPREAD_USE,MAX_SAME_SECTION,true],[MAX_SAME_USE,MAX_SPREAD_USE,MAX_SAME_SECTION,true],[MAX_SAME_USE,MAX_SPREAD_USE,FIRST_SCREEN,true],[MAX_SAME_USE,SPREAD,FIRST_SCREEN,true],[3,SPREAD,FIRST_SCREEN,false]];
/** Places 13 to 48: the next by rank that is not one more of what the same twelve cards show already. A list with nothing else to show goes on by rank. */
function spread(first:readonly PublicListing[],rest:readonly PublicListing[],section:string|undefined,late:(r:PublicListing)=>boolean):PublicListing[]{
 const cards=(list:readonly PublicListing[])=>list.map(r=>cardOf(r,section)),out=cards(first),start=out.length,wait:PublicListing[]=[],open:PublicListing[]=[];
 for(const r of rest){if(open.length>=SPREAD_POOL)break;if(!r.not_featured)(late(r)?wait:open).push(r);}
 const left=new Set(cards([...open,...wait]));
 while(out.length<SPREAD&&left.size){
  const screen=out.slice(Math.floor(out.length/FIRST_SCREEN)*FIRST_SCREEN),count=(list:readonly Card[],is:(c:Card)=>boolean)=>{let n=0;for(const c of list)if(is(c))n++;return n;};
  let hit:Card|undefined;
  for(const [here,all,sections,apart] of SPREAD_STEPS){
   for(const c of left)if(count(screen,x=>x.use===c.use)<here&&count(out,x=>x.use===c.use)<all&&(!!section||count(screen,x=>x.section===c.section)<sections)&&!(apart&&screen.some(x=>sameness(x.row.title,c.row.title)>=0.5))){hit=c;break;}
   if(hit)break;
  }
  if(!hit)break;
  out.push(hit);left.delete(hit);
 }
 return out.slice(start).map(c=>c.row);
}
/** How many products by rank a place after the first screen is chosen from. */
const SPREAD_POOL=240;
/** How far down the marked products the first screen is looked for: far enough for every rule, and a large store costs no more than a small one. */
const POOL=90,POOL_OFFERS=12;
export function storeOrder(rows:readonly PublicListing[],{section,now=Date.now(),groups=GROUPS}:OrderOptions={}):PublicListing[]{
 const sorted=byRank(rows),marked=sorted.filter(r=>r.lead&&!r.not_featured);
 if(!marked.length)return sorted;
 const off:readonly SeasonKind[]=offSeasonKinds(marketOf(rows),now),ramadan=!off.includes("ramadan");
 const inSeason=(r:PublicListing)=>!seasonKinds(r.title).some(k=>off.includes(k));
 const may=(r:PublicListing)=>r.lead==="first"||(inSeason(r)&&(!!section||(!isOpenedCategory(r)&&!isPlainThing(r))));
 // The best of them by rank, the best with an offer label, and in its weeks everything of Ramadan.
 const pool=(size:number)=>{
  const chosen=new Set<PublicListing>();let offers=0;
  for(const r of marked){if(chosen.size>=size)break;if(may(r)){chosen.add(r);if(labelled(r))offers++;}}
  for(const r of marked){if(offers>=POOL_OFFERS)break;if(!chosen.has(r)&&labelled(r)&&may(r)){chosen.add(r);offers++;}}
  if(ramadan)for(const r of marked)if(!chosen.has(r)&&r.title.includes("رمضا")&&may(r))chosen.add(r);
  const cards=marked.filter(r=>chosen.has(r)).map(r=>cardOf(r,section));
  return arrange(ramadan?[...cards.filter(c=>c.ramadan),...cards.filter(c=>!c.ramadan)]:cards,groups,!section);
 };
 let first=pool(POOL);if(first.length<FIRST_SCREEN&&marked.length>POOL)first=pool(marked.length);
 const shown=new Set(first);
 // A list with too few marked products fills its first screen by rank, and a second look-alike waits behind it.
 if(first.length<FIRST_SCREEN)for(const r of sorted){if(first.length>=FIRST_SCREEN)break;if(!shown.has(r)&&!r.not_featured&&(r.lead||inSeason(r))&&(!!section||!isPlainThing(r))&&!first.some(x=>sameness(x.title,r.title)>=0.5)){first.push(r);shown.add(r);}}
 const rest=sorted.filter(r=>!shown.has(r)),next=spread(first,rest,section,r=>!inSeason(r)||(!section&&isPlainThing(r))),placed=new Set(next);
 return [...first,...next,...rest.filter(r=>!placed.has(r))];
}
/** One section of the store, in the order its page shows it. */
export const sectionOrder=(rows:readonly PublicListing[],slug:string,now:number=Date.now()):PublicListing[]=>storeOrder(rows.filter(r=>r.approved_category_slugs?.some(s=>s===slug)),{section:slug,now});
/** The shopper's own orders of a list, the same four on every page that lists products. «الأنسب» is `storeOrder` (or the search's own ranking when she typed a word). */
export const LIST_SORTS=["best","newest","low","high"] as const;
export type ListSort=typeof LIST_SORTS[number];
