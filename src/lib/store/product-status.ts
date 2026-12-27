import type {MarketCode} from "./markets";
import {parsePublicProductPage,type PublicListing,type PublicProductPage} from "./public-catalog";
import {publicRead} from "./public-read";

/**
 * A product that is not in the catalogue (owner, 27 Dec 2026; public_product_status). Asked only after the catalogue said
 * it does not have the product:
 *   unavailable  for now: the page stays open (200) and says so, with no price and nothing to press
 *   moved        gone for good or for more than 60 days, and a very close product is on sale: 301
 *   gone         gone for good, or taken off sale for safety, a brand copy or a wrong page: 410, none of the old text
 *   unknown      never on sale here: 404
 * An answer that cannot be read (the database function is not there yet, a failed read) counts as unknown, which is what the
 * store answered before this existed.
 */
export type ProductStatus={state:"unavailable";page:PublicProductPage}|{state:"moved";to:string}|{state:"gone"}|{state:"unknown"};
const SLUG=/^[a-z0-9][a-z0-9_-]{0,139}$/,UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function parseProductStatus(data:unknown,market:MarketCode,slug:string):ProductStatus{
 if(!data||typeof data!=="object"||Array.isArray(data))return {state:"unknown"};
 const d=data as Record<string,unknown>;
 if(d["state"]==="gone")return {state:"gone"};
 if(d["state"]==="moved")return typeof d["to_slug"]==="string"&&SLUG.test(d["to_slug"])&&d["to_slug"]!==slug?{state:"moved",to:d["to_slug"]}:{state:"gone"};
 if(d["state"]==="out_of_stock"&&typeof d["listing_id"]==="string"&&UUID.test(d["listing_id"])){
  const page=parsePublicProductPage(d["page"],market,d["listing_id"]);
  // Whatever arrives, this page promises no price: no offer, no deal, no other colour to order.
  if(page)return {state:"unavailable",page:{...page,sale:null,quantity_offers:[],colours:[]}};
 }
 return {state:"unknown"};
}
export async function readProductStatus(origin:string,key:string,market:MarketCode,slug:string,request:typeof fetch):Promise<ProductStatus>{
 if(!SLUG.test(slug))return {state:"unknown"};
 try{
  const response=await publicRead(request,origin,key,"status",{p_store:market,p_slug:slug},5000);
  return response.ok?parseProductStatus(await response.json(),market,slug):{state:"unknown"};
 }catch{return {state:"unknown"};}
}

/** What the server hands the page of a product that is not available now. */
export type UnavailableProduct={unavailable:true;slug:string;page:PublicProductPage;similar:PublicListing[];/** Every one of them is the same kind of thing: only then are they called similar. */close:boolean};
export const isUnavailable=(x:unknown):x is UnavailableProduct=>!!x&&typeof x==="object"&&(x as {unavailable?:unknown}).unavailable===true;
