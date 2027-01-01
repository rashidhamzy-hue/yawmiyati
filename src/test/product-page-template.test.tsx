import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render} from "@testing-library/react";
import {ProductPageView} from "@/components/store/ReleasedProductPage";
import {parsePublicProductPage,type PublicDetail,type PublicProductPage} from "@/lib/store/public-catalog";
import {sentencesOf} from "@/components/store/PageParts";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import type {MarketCode} from "@/lib/store/markets";

// An ordinary day: in Ramadan and on the Eids the delivery facts add a sentence of their own, and these tests turned red from 8 February to 11 March 2027.
const ORDINARY_DAY=new Date("2027-01-20T09:00:00Z");
beforeEach(()=>{vi.useFakeTimers({toFake:["Date"],now:ORDINARY_DAY});});afterEach(()=>{vi.useRealTimers();});

/**
 * The product page template (25 Dec 2026): the page as a shopper's landing page. It must stand whole with a title, a
 * price and one picture, drop every part it has no facts for (no empty heading, no placeholder), state the door facts
 * of the shopper's country only, and keep one h1 and an unbroken heading order.
 */
const img="11111111-2222-3333-4444-555555555555.jpg",img2="aaaaaaaa-2222-3333-4444-555555555555.png",vid="aaaaaaaa-1111-2222-3333-444444444444.mp4";
const detail:PublicDetail={listing_id:"l1",slug:"milk-frother-22929",title:"خفاقة حليب كهربائية",price_minor:"10900",currency:"SAR",description:"وصف"};
const full:PublicProductPage={listing_id:"l1",category:"kitchen",title:"خفاقة حليب كهربائية",subtitle:"رغوة في ثوانٍ",description:"خفاقة يدوية تعمل بالبطارية.",
 bullets:["سهلة التنظيف","خفيفة في اليد"],benefit_line:"رغوة ناعمة لقهوتك في ثوانٍ.",in_box:["خفاقة حليب","قاعدة"],how_to_use:["اغمس الرأس في الحليب.","شغّلها 20 ثانية."],
 specs:[{label:"اللون",value:"أسود"},{label:"الطاقة",value:"بطاريتان"}],faq:[{q:"هل تعمل بالبطارية؟",a:"نعم، ببطاريتين."}],seo:{title:"",description:""},
 images:[{id:img,alt:"خفاقة على الطاولة"},{id:img2,alt:"الخفاقة مع قاعدتها"}],videos:[vid],quantity_offers:[],bundle:[],colours:[],sale:null};
const bare:PublicProductPage={...full,subtitle:"",description:"",bullets:[],benefit_line:"",in_box:[],how_to_use:[],specs:[],faq:[],images:[{id:img,alt:"خفاقة"}],videos:[],category:null};
const show=(page:PublicProductPage,market:MarketCode="sa",d:PublicDetail=detail)=>render(<ProductPageView page={page} detail={d} market={market}/>).container;
/** What must hold for every shape of page. */
function sound(c:HTMLElement){
 expect(c.querySelectorAll("h1")).toHaveLength(1);
 const levels=[...c.querySelectorAll("h1,h2,h3,h4")].map(h=>Number(h.tagName[1]));
 expect(levels[0]).toBe(1);
 levels.forEach((l,i)=>{if(i)expect(l-levels[i-1]!).toBeLessThanOrEqual(1);});
 for(const h of c.querySelectorAll("h1,h2,h3,h4,dt,dd,summary,legend"))expect(h.textContent!.trim()).not.toBe("");
 // A heading always has something under it: its section holds more than the heading's own words.
 for(const s of c.querySelectorAll("section")){const h=s.querySelector("h2");if(h)expect(s.textContent!.trim().length).toBeGreaterThan(h.textContent!.trim().length);}
 for(const l of c.querySelectorAll("ul,ol,dl"))expect(l.children.length).toBeGreaterThan(0);
 expect(c.textContent).not.toMatch(/undefined|null|NaN|N\/A|غير متوفر/);
 expect(c.querySelector("[data-price]")!.textContent).toMatch(/\d/);
 expect(c.querySelectorAll("[data-order-now]")).toHaveLength(1);
}
const partIds=(c:HTMLElement)=>[...c.querySelectorAll("[data-page-part]")].map(e=>e.getAttribute("data-page-part"));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("product page template",()=>{
 it("a full page: every part once, in the order a buyer asks",()=>{
  const c=show(full);sound(c);
  expect(partIds(c)).toEqual(["benefits","video","about","box","use","specs","faq"]);
  expect([...c.querySelectorAll("h1,h2")].map(h=>h.textContent)).toEqual(["خفاقة حليب كهربائية","أبرز المزايا","فيديو المنتج","عن المنتج","محتويات العلبة","طريقة الاستخدام","المواصفات","أسئلة شائعة"]);
  // The buy box comes before the facts box, which comes before the details.
  const order=["[data-price]","[data-buy-box]","[data-service-facts]","[data-page-part=benefits]","[data-page-parts]","[data-ask-assistant]"].map(s=>c.querySelector(s)!);
  order.forEach((el,i)=>{expect(el).not.toBeNull();if(i)expect(order[i-1]!.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();});
  // Specifications are a real definition list.
  expect([...c.querySelectorAll("[data-page-part=specs] dt")].map(e=>e.textContent)).toEqual(["اللون","الطاقة"]);
  expect(c.querySelector("[data-benefit-line]")!.textContent).toBe("رغوة ناعمة لقهوتك في ثوانٍ.");
 });
 it("a title, a price and one picture only: the page is whole, with no part and no empty heading",()=>{
  const c=show(bare);sound(c);
  expect(partIds(c)).toEqual([]);
  expect(c.querySelector("[data-page-parts]")).toBeNull();
  expect(c.querySelector("[data-benefit-line]")).toBeNull();
  expect(c.querySelectorAll("h2")).toHaveLength(0);
  expect(c.querySelectorAll("[data-product-gallery] img")).toHaveLength(1);
  // One picture: nothing to swipe, so no dots, counter or small pictures.
  expect(c.querySelector("[data-gallery-dots]")).toBeNull();expect(c.querySelector("[data-gallery-thumbs]")).toBeNull();
  expect(c.querySelector("[data-service-facts]")).not.toBeNull();expect(c.querySelector("[data-buy-bar]")).not.toBeNull();
  expect(c.querySelector("[data-section-link]")).toBeNull();
 });
 it("the database's page without a description is still a page (it used to fall back to a page with no buy box)",()=>{
  const page=parsePublicProductPage({listing_id:"l1",market:"sa",release:"public_approved",images:[{id:img,alt:""}],page:{title:"خفاقة حليب كهربائية"}},"sa","l1");
  expect(page).not.toBeNull();
  const c=show(page!);sound(c);
  // The parser says the box holds the product itself; under a title that says the same, that line is not drawn.
  expect(partIds(c)).toEqual([]);
 });
 it("each optional part missing in turn leaves the others in order",()=>{
  const without:Record<string,Partial<PublicProductPage>>={benefits:{bullets:[]},video:{videos:[]},about:{description:""},box:{in_box:[]},use:{how_to_use:[]},specs:{specs:[]},faq:{faq:[]}};
  const all=["benefits","video","about","box","use","specs","faq"];
  for(const [gone,patch] of Object.entries(without)){
   const c=show({...full,...patch});sound(c);
   expect(partIds(c)).toEqual(all.filter(p=>p!==gone));
   cleanup();
  }
  // No benefit line: the subtitle stands in; neither: no line at all.
  expect(show({...full,benefit_line:""}).querySelector("[data-benefit-line]")!.textContent).toBe("رغوة في ثوانٍ");cleanup();
  expect(show({...full,benefit_line:"",subtitle:""}).querySelector("[data-benefit-line]")).toBeNull();
 });
 it("every part is open at every width; a long list shows its beginning, and the rest is in the page and one tap away",()=>{
  const c=show(full);
  expect(c.querySelectorAll("[data-page-parts] h2 button")).toHaveLength(0);
  expect(c.querySelector("[data-page-parts] [aria-expanded]")).toBeNull();
  expect(c.querySelector("[data-page-part=specs] .hidden")).toBeNull();cleanup();
  // Eight lines are simply shown; a longer list closes after six.
  const lines=(n:number)=>Array.from({length:n},(_,i)=>"قطعة رقم "+(i+1));
  expect(show({...full,in_box:lines(8)}).querySelectorAll("[data-page-part=box] li.hidden")).toHaveLength(0);cleanup();
  const long=show({...full,in_box:lines(19)}),box=long.querySelector("[data-page-part=box]")!,more=box.querySelector<HTMLButtonElement>("button")!;
  expect(box.querySelectorAll("li")).toHaveLength(19);expect(box.querySelectorAll("li.hidden")).toHaveLength(13);
  expect(more.getAttribute("aria-expanded")).toBe("false");expect(long.querySelector("#"+more.getAttribute("aria-controls"))).not.toBeNull();
  fireEvent.click(more);
  expect(box.querySelectorAll("li.hidden")).toHaveLength(0);expect(more.getAttribute("aria-expanded")).toBe("true");
 });
 it("the guide's tip stands with the steps it was taken from, once",()=>{
  const c=show({...full,how_to_use:["اغمس الرأس في الحليب.","شغّلها 20 ثانية.","اغسل الرأس بالماء بعد كل استخدام."]});sound(c);
  const use=c.querySelector("[data-page-part=use]")!;
  expect(use.querySelectorAll("ol li")).toHaveLength(2);expect(use.querySelector("[data-guide-tip]")!.textContent).toContain("اغسل الرأس");
  expect(c.textContent!.split("اغسل الرأس بالماء")).toHaveLength(2);
 });
 it("a quantity offer: clear choices with the saving and the price per piece from the real prices, and the bar follows the choice",()=>{
  const c=show({...full,quantity_offers:[{quantity:2,price_minor:18900},{quantity:3,price_minor:24900},{quantity:4,price_minor:99900}]});sound(c);
  const options=[...c.querySelectorAll("[data-quantity-option]")];
  // 4 for 999 is dearer than 4 × 109: never offered.
  expect(options.map(o=>o.getAttribute("data-quantity-option"))).toEqual(["1","2","3"]);
  // Saudi Arabia: the price of each choice, no word for a saving and no "instead of" (owner, 30 Dec 2026).
  expect(options[1]!.textContent).toContain("189");expect(options[2]!.textContent).toContain("249");
  expect(options.map(o=>o.textContent).join(" ")).not.toMatch(/وفّر|بدل|327/);
  const bar=c.querySelector("[data-buy-bar]")!;
  // The bar says what she pays at the door: the price and the delivery in one figure (30 Dec 2026).
  expect(bar.textContent).toContain("المجموع عند الاستلام");expect(bar.textContent).toContain("137");expect(bar.textContent).toContain("مع التوصيل 28");
  expect(bar.querySelectorAll("button")).toHaveLength(1);
  expect(c.querySelector("[data-door-sum]")!.textContent).toContain("137");
  fireEvent.click(options[2]!.querySelector("input")!);
  expect(bar.textContent).toContain("3 قطع");expect(bar.textContent).toContain("277");
  expect(c.querySelector("[data-door-sum]")!.textContent).toContain("277");
  expect(c.querySelector("[data-gallery-count]")!.getAttribute("data-gallery-count")).toBe("3");
  // The other stores say the saving and what the pieces cost one by one.
  cleanup();
  const others=[...show({...full,quantity_offers:[{quantity:2,price_minor:18900},{quantity:3,price_minor:24900}]},"ae",{...detail,currency:"AED"}).querySelectorAll("[data-quantity-option]")];
  expect(others[1]!.textContent).toMatch(/وفّر.*29/);expect(others[2]!.textContent).toMatch(/وفّر.*78/);expect(others[2]!.textContent).toContain("327");
 });
 it("no offer: no quantity question at all",()=>{
  const c=show(full);
  expect(c.querySelector("[data-quantity-option]")).toBeNull();expect(c.querySelector("fieldset")).toBeNull();
 });
 it("a real earlier price is crossed out; an offer without one shows no crossed-out price",()=>{
  const ends=new Date(Date.now()+6*3600_000).toISOString();
  // Saudi Arabia shows no earlier price at all (owner, 30 Dec 2026).
  expect(show({...full,sale:{price_minor:8900,ends_at:ends,was_price_minor:10900}}).querySelector("[data-was-price],s")).toBeNull();cleanup();
  const withWas=show({...full,sale:{price_minor:8900,ends_at:ends,was_price_minor:10900}},"ae",{...detail,currency:"AED"});sound(withWas);
  expect(withWas.querySelector("[data-price]")!.textContent).toContain("89");expect(withWas.querySelector("[data-was-price]")!.textContent).toContain("109");cleanup();
  const noWas=show({...full,sale:{price_minor:8900,ends_at:ends,was_price_minor:null}});
  expect(noWas.querySelector("[data-was-price]")).toBeNull();expect(noWas.querySelector("s")).toBeNull();cleanup();
  // An "offer" that is not below the price is not an offer.
  const dearer=show({...full,sale:{price_minor:12900,ends_at:ends,was_price_minor:null}});
  expect(dearer.querySelector("[data-price]")!.textContent).toContain("109");
 });
 it("the facts box states each country's confirmed facts, and only those",()=>{
  for(const market of ["sa","ae","om","eg","iq"] as const){
   const service=customerServiceCopy[market];
   const c=show({...full},market,{...detail,currency:"X"});sound(c);
   const box=c.querySelector("[data-service-facts]")!;
   expect(box.querySelector("[data-fact=payment]")!.textContent).toContain(service.paymentHeadingCash);
   // The fee stands under the price and in the total: the facts box says only how long delivery takes (no third time).
   expect(box.querySelector("[data-fact=delivery]")!.textContent).not.toContain(service.topStripShort.split(" · ")[0]!);
   expect(box.querySelector("[data-fact=delivery]")!.textContent).toContain(service.deliveryShort||service.delivery);
   expect(box.querySelector("[data-fact=returns]")!.textContent).toContain(service.returnsShort);
   // The full sentences, word for word, and the policy page are one tap away.
   expect(box.textContent).toContain(service.delivery);
   for(const s of sentencesOf(service.returns))expect(box.textContent).toContain(s);
   expect(box.querySelectorAll("a")).toHaveLength(1);
   expect(box.querySelector("[data-policy-link]")!.getAttribute("href")).toBe("/"+market+"/info/shipping-returns");
   // Another country's fee never appears.
   for(const other of ["sa","ae","om","eg","iq"] as const)if(other!==market)expect(c.textContent).not.toContain(customerServiceCopy[other].topStripShort.split(" · ")[0]!);
   cleanup();
  }
 });
 it("Oman and Iraq state no delivery time (none is confirmed); Saudi Arabia, the UAE and Egypt state theirs",()=>{
  const time=/\d|يوم|أيام|ساعة|أسبوع/;
  for(const market of ["om","iq"] as const){const c=show(full,market);expect(c.querySelector("[data-fact=delivery] [data-fact-short]")!.textContent).not.toMatch(time);cleanup();}
  for(const market of ["sa","ae","eg"] as const){const c=show(full,market);expect(c.querySelector("[data-fact=delivery] [data-fact-short]")!.textContent).toMatch(time);cleanup();}
 });
 it("Egypt: one fee for every governorate, so the total is stated; the parcel rule is said before she orders",()=>{
  const c=show(full,"eg",{...detail,price_minor:"54900",currency:"EGP"});sound(c);
  expect(c.querySelector("[data-door-fee]")!.getAttribute("data-door-fee")).toBe("10500");
  expect(c.querySelector("[data-door-sum]")!.textContent).toContain("654");
  expect(c.querySelector("[data-buy-bar]")!.textContent).toContain("مع التوصيل 105 ج.م");expect(c.querySelector("[data-buy-bar]")!.textContent).toContain("654");
  expect(c.querySelector("[data-price-delivery]")!.textContent).toContain("التوصيل 105 ج.م للطلب كله");
  expect(c.querySelector("[data-order-note]")!.textContent).toBe(customerServiceCopy.eg.orderNote);
  cleanup();
  expect(show(full,"sa").querySelector("[data-order-note]")).toBeNull();
 });
 it("the buy bar: the total at the door, the delivery fee in it and one button; out of reach while it is off screen",()=>{
  const c=show(full,"om",{...detail,price_minor:"18500",currency:"OMR"});
  const bar=c.querySelector("[data-buy-bar]")!;
  expect(bar.textContent).toContain("المجموع عند الاستلام");expect(bar.textContent).toContain("21.500");expect(bar.textContent).toMatch(/التوصيل 3/);
  expect(bar.querySelectorAll("button,a")).toHaveLength(1);
  expect(bar.getAttribute("aria-hidden")).toBe("false");expect(bar.hasAttribute("inert")).toBe(false);
 });
 it("the gallery: the first picture is fetched first, the rest wait; the video has its own place, only a button until she presses it",()=>{
  const c=show(full);
  const imgs=[...c.querySelectorAll<HTMLImageElement>("[data-product-gallery] [aria-roledescription=slide] > img")];
  expect(imgs).toHaveLength(2);
  expect(imgs[0]!.getAttribute("fetchpriority")).toBe("high");expect(imgs[0]!.getAttribute("loading")).toBeNull();
  expect(imgs[0]!.getAttribute("srcset")).toContain("360w");expect(imgs[0]!.getAttribute("width")).toBe("800");
  expect(imgs[1]!.getAttribute("loading")).toBe("lazy");
  for(const frame of c.querySelectorAll("[aria-roledescription=slide]"))expect(frame.className).toContain("ym-gallery-frame");
  expect(c.querySelector("video")).toBeNull();
  // Enlarging: a labelled button on every picture; the large picture exists only once asked for, and closes again.
  const zoom=c.querySelectorAll<HTMLButtonElement>("[data-gallery-zoom]");
  expect(zoom).toHaveLength(2);expect(zoom[0]!.getAttribute("aria-label")).toBe(shopCopy("sa").enlargePhoto);
  expect(c.querySelector("[data-gallery-enlarged]")).toBeNull();
  fireEvent.click(zoom[0]!);
  const dialog=c.querySelector("[data-gallery-enlarged]")!;
  expect(dialog.querySelector("img")!.getAttribute("alt")).toBe("خفاقة على الطاولة");
  fireEvent.click(dialog.querySelector("button")!);
  expect(c.querySelector("[data-gallery-enlarged]")).toBeNull();
  // The keyboard moves through the pictures; in a right-to-left page the next one is to the left.
  const strip=c.querySelector<HTMLElement>("[aria-roledescription=carousel]")!;
  expect(strip.getAttribute("tabindex")).toBe("0");
  fireEvent.keyDown(strip,{key:"ArrowLeft"});
  expect(c.querySelector("[data-gallery-thumbs] [aria-current=true]")!.getAttribute("aria-label")).toBe(shopCopy("sa").photo(2,2));
  // The button on the picture leads to the video's own place and starts it there.
  expect(c.querySelector("[data-product-gallery] video")).toBeNull();
  fireEvent.click(c.querySelector<HTMLButtonElement>("[data-gallery-watch]")!);
  const video=c.querySelector("[data-page-part=video] video")!;
  expect(video.hasAttribute("muted")).toBe(false);expect(video.querySelector("source")!.getAttribute("src")).toBe("/media/v/"+vid);
 });
 it("claims nothing it cannot know: no rating, sold count, stock pressure, timer or warranty",()=>{
  const c=show({...full,quantity_offers:[{quantity:2,price_minor:18900}]});
  expect(c.textContent).not.toMatch(/تقييم|نجوم|بيع منه|قطعة مباعة|الكمية محدودة|آخر قطعة|ينتهي العرض|ضمان|الأكثر مبيعًا|الأكثر طلبًا/);
 });
});
