/**
 * A product's brand, for the shopping feed and the Product structured data (owner, 25 Dec 2026):
 * "use the product's real brand only when the product page confirms it's genuine; otherwise no brand field.
 * Never the store's own name as the brand."
 *
 * Today no field of the catalogue says that a product is a genuine brand item, so nothing sets `brand_verified`
 * and every feed item and every Product node goes out with no brand (the feed keeps `identifier_exists: no`).
 * This is the hook for a later products session: when a product's page has been checked and confirms the maker,
 * the catalogue row carries `brand_verified` (the maker's name as printed on the product) and both outputs use it.
 * The store's own name is refused here, whatever a row says.
 */
import {BRAND} from "@/lib/brand";
export type WithVerifiedBrand={readonly brand_verified?:string|null};
/** The store's own names, from the brand configuration (src/lib/brand.ts): never a product's brand. */
const escapeRe=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const STORE_NAMES=new RegExp(escapeRe(BRAND.nameAr)+"|"+escapeRe(BRAND.nameLatin),"i");
/** The confirmed maker's name, or null: absent, empty, too long, or the store's own name. */
export function verifiedBrand(row:WithVerifiedBrand|object):string|null{
 const raw=(row as WithVerifiedBrand).brand_verified;
 if(typeof raw!=="string")return null;
 const name=raw.replace(/\s+/g," ").trim();
 return name.length>=2&&name.length<=70&&!STORE_NAMES.test(name)?name:null;
}
