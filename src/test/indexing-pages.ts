/**
 * Every page type of the storefront with the robots tag its own route head writes, for the two indexing tests
 * (switch off: indexing-switch.test.ts; switch on, by a mock: indexing-switch-on.test.ts).
 * The heads are the real ones: each route file is imported and its `head` is called.
 */
import {MARKET_CODES} from "@/lib/seo/site";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";

type Head=(ctx:unknown)=>{meta?:readonly Record<string,unknown>[]}|undefined;
type RouteModule={Route:{options:{head?:Head}}};
const routes=import.meta.glob<RouteModule>("../routes/*.tsx");
const CURRENCY:Record<MarketCode,string>={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"};
export const listingFor=(market:MarketCode):PublicListing=>({listing_id:"L1",slug:"milk-frother",title:"خفّاقة حليب",price_minor:"8900",currency:CURRENCY[market]});

/** The robots tag a route's head writes; undefined when the route states none (the root's default then applies). */
export async function routeRobots(file:string,ctx:Record<string,unknown>={}):Promise<string|undefined>{
 const load=routes["../routes/"+file+".tsx"];
 if(!load)throw Error("no route file "+file);
 const head=(await load()).Route.options.head;
 const tags=(head?.({params:{},loaderData:undefined,match:{search:{}},...ctx})?.meta??[]).filter(m=>m["name"]==="robots");
 if(tags.length>1)throw Error(file+" writes more than one robots tag");
 return tags[0]?.["content"] as string|undefined;
}

export type PageCase={page:string;file:string;ctx?:Record<string,unknown>};
/** Pages a search engine may read once the switch is on. */
export function publicPages():PageCase[]{
 return [{page:"/",file:"index"},{page:"/sa/help",file:"sa.help"},...MARKET_CODES.flatMap((m):PageCase[]=>[
  {page:`/${m}`,file:`${m}.index`},
  {page:`/${m}/c/kitchen`,file:`${m}.c.$slug`,ctx:{params:{slug:"kitchen"}}},
  {page:`/${m}/p/milk-frother`,file:`${m}.p.$slug`,ctx:{params:{slug:"milk-frother"},loaderData:{...listingFor(m),description:"وصف"}}},
  {page:`/${m}/info/help`,file:`${m}.info.$topic`,ctx:{params:{topic:"help"}}},
  {page:`/${m}/info/shipping-returns`,file:`${m}.info.$topic`,ctx:{params:{topic:"shipping-returns"}}},
  {page:`/${m}/offers`,file:`${m}.offers`},
  {page:`/${m}/offers/today`,file:`${m}.offers_.today`},
  {page:`/${m}/set/coffee-corner`,file:`${m}.set.$slug`,ctx:{params:{slug:"coffee-corner"},loaderData:{rows:[listingFor(m)],offers:{bundles:[{id:"b",slug:"coffee-corner",title:"ركن القهوة",price_minor:1,items:[{listing_id:listingFor(m).listing_id,quantity:1}]}]}}}},
 ])];
}
/** Pages that are never indexed, whatever the switch says. */
export function privatePages():PageCase[]{
 return [{page:"/admin",file:"admin"},{page:"/admin/details",file:"admin_.details"},{page:"/admin/orders",file:"admin_.orders"},{page:"/admin/customers",file:"admin_.customers"},{page:"/admin/money",file:"admin_.money"},{page:"/admin/settings",file:"admin_.settings"},{page:"/admin/analytics",file:"admin_.analytics"},{page:"/admin/insights",file:"admin_.insights"},{page:"/admin/marketing",file:"admin_.marketing"},{page:"/admin/products",file:"admin_.products"},...MARKET_CODES.flatMap((m):PageCase[]=>[
  {page:`/${m}/cart`,file:`${m}.cart`},
  {page:`/${m}/checkout`,file:`${m}.checkout`},
  {page:`/${m}/order/abc`,file:`${m}.order.$id`,ctx:{params:{id:"abc"}}},
  {page:`/${m}/search`,file:`${m}.search`},
 ])];
}
/** Addresses that found nothing to show (unknown section, topic, product): never indexed either. */
export function emptyPages():PageCase[]{
 return MARKET_CODES.flatMap((m):PageCase[]=>[
  {page:`/${m}/c/garden`,file:`${m}.c.$slug`,ctx:{params:{slug:"garden"}}},
  {page:`/${m}/info/nothing`,file:`${m}.info.$topic`,ctx:{params:{topic:"nothing"}}},
  {page:`/${m}/p/unknown`,file:`${m}.p.$slug`,ctx:{params:{slug:"unknown"},loaderData:null}},
 ]);
}
/** Every route file is in one of the lists (or is a layout / the root, which state no page of their own). */
export const routeFiles=():string[]=>Object.keys(routes).map(k=>k.replace("../routes/","").replace(/\.tsx$/,""));
export const STAGING_HOSTS=["yawmiyati-storefront-staging.rashid-hamzy.workers.dev","staging.yawmiyati.shop","localhost"];
