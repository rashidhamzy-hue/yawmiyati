import type {MarketCode} from "../markets";
import type {PublicCategorySlug} from "../public-catalog";
import type {StoreGuides} from "./types";
/**
 * The guide of a section page (1 Jan 2027): an introduction of 80 to 120 words and three buying questions, about the products this store holds.
 * Loaded on its own (one small file per store), never part of a page's code: the server puts the one guide shown into the page's seed
 * (page-seed-loader.ts), the browser asks for it only after a move inside the store.
 */
export type SectionGuide={readonly slug:string;readonly intro:readonly [string,string];readonly questions:readonly (readonly [string,string])[]};
const FILES:Record<MarketCode,()=>Promise<{guides:StoreGuides}>>={sa:()=>import("./sa"),ae:()=>import("./ae"),om:()=>import("./om"),eg:()=>import("./eg"),iq:()=>import("./iq")};
export async function sectionGuide(market:MarketCode,slug:string):Promise<SectionGuide|null>{
 const [{guides},{ADVICE,QUESTIONS}]=await Promise.all([FILES[market](),import("./advice")]);
 const g=Object.hasOwn(guides,slug)?guides[slug as PublicCategorySlug]:undefined;
 if(!g)return null;
 const bank=QUESTIONS[slug as PublicCategorySlug] as Record<string,{q:string;a:string}>;
 return {slug,intro:[g.open,g.advice??ADVICE[slug as PublicCategorySlug]],questions:g.ask.map(id=>{const x=bank[id]!;return [x.q,x.a] as const;})};
}
