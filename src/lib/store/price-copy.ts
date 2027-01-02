import type {MarketCode} from "./markets";
import {formatMoney} from "./money";
import {perPiece} from "../../../supabase/functions/_shared/pricing/per-piece";
import {deliveryCharge} from "../../../supabase/functions/_shared/pricing/offer-rules";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
/**
 * EVERY SENTENCE ABOUT A PRICE, AN OFFER OR DELIVERY (owner, 1 Jan 2027, session M2): one place, one wording, in every store. A
 * page never writes such a sentence itself: it hands over the amount and shows the answer, and the amount comes from the same rule
 * the order server uses (offer-rules.ts, per-piece.ts). src/test/one-set-of-sentences.test.tsx draws every place for the same basket
 * and fails when two of them show another figure or another sentence.
 */
type Minor=bigint|number|string;
const pieces=(n:number)=>n===1?"قطعة واحدة":counted(n,NOUNS.piece);
export const priceWords={
 /** Under a product's price, and wherever a page explains what delivery costs. */
 fee:(amount:string)=>"التوصيل "+amount+" للطلب كله، مهما كان عدد المنتجات.",
 addMore:(amount:string)=>"أضف بـ "+amount+" أخرى ليصبح التوصيل مجانيًا.",
 free:"التوصيل مجاني لهذا الطلب.",
 /** The bar of the cart, and the product page's while the cart already holds something (`choice`: with the product on the page). */
 left:(amount:string)=>"بقي "+amount+" ليصبح التوصيل مجانيًا",
 leftWithChoice:(amount:string)=>"مع هذا المنتج بقي "+amount+" ليصبح التوصيل مجانيًا",
 freeWithChoice:"مع هذا المنتج يصبح التوصيل مجانيًا",
 /** Small places: one line beside a total. */
 plusFee:(amount:string)=>"+ التوصيل "+amount,
 withFee:(amount:string)=>"مع التوصيل "+amount,
 pieces,
 piecesFor:(quantity:number,amount:string)=>pieces(quantity)+" بـ "+amount,
 /** Beside the price of several pieces: what one piece alone costs today. */
 single:(amount:string)=>"القطعة الواحدة "+amount,
 setOf:(n:number)=>"طقم من "+counted(n,NOUNS.piece),
 addWith:(name:string,amount:string)=>"أضف معه "+name+" بـ "+amount,
 totalAtDoor:"المجموع عند الاستلام",
 payLater:"لا تدفع شيئًا الآن. تدفع نقدًا عند الاستلام.",
 changed:(amount:string)=>"تغيّر السعر منذ فتحت الصفحة. المجموع الجديد: "+amount+". هل تريد المتابعة؟",
 goOn:"نعم، أرسل الطلب",
} as const;
/** «89.50 ر.س للقطعة», with «نحو» when the division leaves a remainder (pricing/per-piece.ts). */
export const eachPiece=(total:Minor,quantity:number,market:MarketCode):string=>{const p=perPiece(total,quantity,market);return (p.exact?"":"نحو ")+formatMoney(p.minor,market)+" للقطعة";};
/** «قطعتان بـ 179 ر.س (89.50 ر.س للقطعة)». */
export const severalPieces=(total:Minor,quantity:number,market:MarketCode):string=>priceWords.piecesFor(quantity,formatMoney(BigInt(total),market))+" ("+eachPiece(total,quantity,market)+")";
/** What an order of this amount pays for delivery, and what is missing to the store's free amount (null: free already, or the store has none). */
export function deliveryOf(market:MarketCode,products:Minor,threshold:number|null){
 const sum=Number(products),charge=deliveryCharge(market,sum,threshold);
 return {...charge,left_minor:threshold===null||charge.free?null:threshold-sum};
}
/** The delivery sentences of one order: the fee and what is missing, or that it is free. */
export function deliverySentences(market:MarketCode,products:Minor,threshold:number|null):string[]{
 const d=deliveryOf(market,products,threshold);
 if(d.free)return [priceWords.free];
 return [priceWords.fee(formatMoney(BigInt(d.fee_minor),market)),...(d.left_minor?[priceWords.addMore(formatMoney(BigInt(d.left_minor),market))]:[])];
}
