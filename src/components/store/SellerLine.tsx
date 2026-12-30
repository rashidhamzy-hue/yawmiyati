import {sellerShown} from "@/lib/store/seller";
/** The seller line and the contact address, wherever they stand (seller.ts: off and empty, so nothing is drawn). */
export function SellerLine({className}:{className?:string}){
 const seller=sellerShown();if(!seller)return null;
 return <p className={className} data-seller=""><span>{seller.line}</span>{seller.contact&&<>{" · "}{seller.href?<a href={seller.href} className="underline underline-offset-4"><bdi>{seller.contact}</bdi></a>:<bdi>{seller.contact}</bdi>}</>}</p>;
}
