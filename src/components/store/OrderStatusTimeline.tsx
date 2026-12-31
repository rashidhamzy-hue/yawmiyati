import {Check} from "lucide-react";
import {markets,type MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {productHref} from "./ProductTile";
import {orderTimeline,type OrderStatusAnswer,type PublicStatus} from "@/lib/store/order-status";
import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
/** The drawing of each state the order site reports. A confirmed order is being prepared; a state without a drawing of its own shows none. */
const STATUS_ICON:Partial<Record<PublicStatus,PictureId>>={placed:"status-received",confirmed:"status-confirmed",shipped:"status-on-the-way",delivered:"status-delivered",cancelled:"status-cancelled"};
const NOW_ICON:Partial<Record<PublicStatus,PictureId>>={...STATUS_ICON,confirmed:"status-preparing"};

const day=(iso:string,market:MarketCode)=>{try{return new Intl.DateTimeFormat(markets[market].numberLocale,{day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(iso));}catch{return iso.slice(0,10);}};
/**
 * One order's status on the order page: the steps the order site reported, each with its date, and one sentence about
 * what comes next. Only facts the store already states: the confirmation call, cash on delivery, the returns sentence.
 * No delivery time, no courier, no tracking number (the data holds none).
 */
/** `numbered`: show the order number above the steps (off when the thank-you block above already shows it). */
export function OrderStatusTimeline({market,order,numbered=true}:{market:MarketCode;order:OrderStatusAnswer;numbered?:boolean}){
 const shop=shopCopy(market),rows=orderTimeline(order);
 const next=order.unfilled?shop.orderUnfilled:order.status==="placed"?shop.orderThanksBody:order.status==="delivered"?customerServiceCopy[market].returns:shop.orderNext[order.status];
 return <div className="mt-5 rounded-card border border-border bg-surface p-4" data-order-status={order.status}>
  {numbered&&<><p className="text-sm text-muted-foreground">{shop.orderNumberLabel}</p><p className="mt-1 font-display text-2xl font-extrabold tracking-wide"><bdi dir="ltr">{order.order_number}</bdi></p></>}
  {NOW_ICON[order.status]&&placedPicture(NOW_ICON[order.status]!)&&<PlacePicture id={NOW_ICON[order.status]!} sizes="96px" soon className="mx-auto mb-2 mt-3 h-24 w-24 object-contain"/>}
  <h2 className={"text-sm font-extrabold "+(numbered?"mt-4 border-t border-border pt-3":"")}>{shop.orderStatusTitle}</h2>
  <ol className="mt-3 space-y-3">{rows.map(r=><li key={r.status} aria-current={r.state==="current"?"step":undefined} className={"flex items-start gap-3 text-sm "+(r.state==="ahead"?"text-muted-foreground":"")}>
   {STATUS_ICON[r.status]&&placedPicture(STATUS_ICON[r.status]!)?<PlacePicture id={STATUS_ICON[r.status]!} sizes="40px" className={"h-10 w-10 shrink-0 object-contain "+(r.state==="ahead"?"opacity-45 grayscale":"")}/>:<span aria-hidden="true" className={"mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border "+(r.state==="ahead"?"border-border bg-card":"border-primary bg-primary text-primary-foreground")}>{r.state!=="ahead"&&<Check className="h-3 w-3"/>}</span>}
   <span className="min-w-0 flex-1"><span className={r.state==="current"?"font-extrabold":"font-medium"}>{shop.orderSteps[r.status]}</span>
    {r.state==="current"&&<span className="sr-only"> ({shop.orderStatusNow})</span>}
    {r.at&&<time dateTime={r.at} className="block text-xs text-muted-foreground">{day(r.at,market)}</time>}</span>
  </li>)}</ol>
  <p className="mt-4 border-t border-border pt-3 text-sm leading-7" data-order-next="">{next}</p>
  {order.unfilled?.similar&&<p className="mt-1 text-sm leading-7" data-order-similar="">{order.unfilled.similar.close?shop.orderUnfilledClose:shop.orderUnfilledSame} <a href={productHref(market,order.unfilled.similar.slug)} className="font-semibold text-primary underline underline-offset-4">{order.unfilled.similar.title}</a></p>}
 </div>;
}
