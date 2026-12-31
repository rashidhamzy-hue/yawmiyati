import {afterEach,describe,expect,it,vi} from "vitest";
import {act,cleanup,fireEvent,render} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {readFileSync} from "node:fs";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {MarketCode} from "@/lib/store/markets";

// The cart holds only its own lines, so its shelf reads the home page's products: the test answers that read itself and
// counts when it was asked for at all (never without something kept after a yes).
const homeRead=vi.fn();
vi.mock("@/lib/store/catalog-view-client",()=>({useCatalogRows:(...a:unknown[])=>homeRead(...a)}));
const {PRIVATE_SECTIONS,forgetAllPicks,forgetPicks,picksFor,privateProduct,readPickMemory,rememberOrdered,rememberSeen}=await import("@/lib/store/picks");
const {readViewed,rememberViewed}=await import("@/lib/store/recently-viewed");
const {PicksForYou}=await import("@/components/store/PicksForYou");
const {shopCopy}=await import("@/lib/store/shop-copy");
const {pageCopy}=await import("@/lib/store/page-copy");

const CONSENT="yawmiyati.consent.v1",VIEWED="yawmiyati.viewed.v1.sa",PICKS="yawmiyati.picks.v1.sa";
const answer=(v:"granted"|"denied"|null)=>{if(v)window.localStorage.setItem(CONSENT,v);else window.localStorage.removeItem(CONSENT);};
// Invented products: nothing here is a real listing.
const p=(slug:string,title:string,section:string,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:"id-"+slug,slug,title,price_minor:"9900",currency:"SAR",approved_category_slugs:[section],rank:10,...extra} as PublicListing);
const ROWS=[
 p("blender-hand","خلاط يدوي للعصير","kitchen"),p("blender-soup","خلاط شوربة بوعاء زجاجي","kitchen"),p("blender-big","خلاط فواكه بثلاث سرعات","kitchen"),
 p("blender-off","خلاط مكسرات صامت","kitchen",{not_featured:true}),p("blender-quiet","خلاط قهوة مثلجة","kitchen"),
 p("fan-desk","مروحة مكتب هادئة","appliances"),p("fan-stand","مروحة عمودية بخمس ريش","appliances"),p("fan-hand","مروحة يد للرحلات","appliances"),
 p("lamp","مصباح قراءة بذراع مرن","home"),
 p("massage-neck","جهاز تدليك الرقبة","wellness"),p("massage-back","جهاز تدليك الظهر","wellness"),p("massage-foot","جهاز تدليك القدمين","wellness"),
 p("shaver-a","ماكينة حلاقة للرجال","grooming"),p("shaver-b","ماكينة حلاقة مقاومة للماء","grooming"),
 p("epilator-a","جهاز إزالة الشعر للسيدات","beauty"),p("epilator-b","جهاز إزالة الشعر بالليزر المنزلي","beauty"),
];
const slugs=(rows:readonly PublicListing[])=>rows.map(r=>r.slug);
const see=(slug:string,market:MarketCode="sa")=>{const row=ROWS.find(r=>r.slug===slug)!;rememberViewed(market,slug);rememberSeen(market,row);};
const shelf=(c:HTMLElement)=>c.querySelector("[data-picks]");
afterEach(()=>{cleanup();window.localStorage.clear();homeRead.mockReset();});

describe("picked for you: a visitor without a yes sees the normal store",()=>{
 it("no answer: nothing is written and the shelf draws nothing",()=>{
  see("blender-hand");rememberOrdered("sa",["fan-desk"]);
  expect(window.localStorage.length).toBe(0);expect(readPickMemory("sa")).toEqual({seen:[],ordered:[]});
  const {container}=render(<PicksForYou market="sa" rows={ROWS} where="home"/>);
  expect(container.innerHTML).toBe("");
 });
 it("a no: what an earlier yes kept is removed, by the shelf, by a view and by an order",()=>{
  for(const again of [()=>{render(<PicksForYou market="sa" rows={ROWS} where="home"/>);},()=>{see("fan-desk");},()=>{rememberOrdered("sa",["lamp"]);rememberViewed("sa","lamp");}]){
   answer("granted");see("blender-hand");rememberOrdered("sa",["fan-desk"]);
   expect(window.localStorage.getItem(PICKS)).not.toBeNull();expect(window.localStorage.getItem(VIEWED)).not.toBeNull();
   answer("denied");again();
   expect(window.localStorage.getItem(PICKS)).toBeNull();expect(window.localStorage.getItem(VIEWED)).toBeNull();
   cleanup();window.localStorage.clear();
  }
 });
 it("the no itself empties every store at once (the consent prompt calls this)",()=>{
  answer("granted");see("blender-hand","sa");see("fan-desk","ae");
  forgetAllPicks();
  expect(Object.keys(window.localStorage)).toEqual([CONSENT]);
 });
 it("the server's HTML holds nothing, even for a browser that said yes: no room is kept and nothing moves in",()=>{
  answer("granted");see("blender-hand");see("fan-desk");
  expect(renderToString(<PicksForYou market="sa" rows={ROWS} where="home"/>)).toBe("");
 });
 it("the cart's shelf asks for the home page's products only when this browser kept something after a yes",()=>{
  homeRead.mockReturnValue({state:"ready",rows:[]});
  render(<PicksForYou market="sa" where="cart"/>);
  expect(homeRead.mock.calls.every(c=>c[1]==="home"&&JSON.stringify(c[2])==="{}"&&c[3]===false)).toBe(true);
  cleanup();homeRead.mockClear();homeRead.mockReturnValue({state:"ready",rows:ROWS});
  answer("granted");see("blender-hand");
  const {container}=render(<PicksForYou market="sa" skip={["id-blender-soup","id-blender-off"]} where="cart"/>);
  expect(homeRead.mock.calls.at(-1)![3]).toBe(true);
  // What the cart already shows is left out, and so is what she looked at.
  expect([...container.querySelectorAll("[data-product-tile]")].map(t=>t.getAttribute("data-slug"))).toEqual(["blender-big","blender-quiet"]);
 });
});

describe("picked for you: only what she can order now",()=>{
 const memory=(seen:string[],ordered:string[]=[])=>({seen:seen.map(s=>{const r=ROWS.find(x=>x.slug===s)!;return {slug:s,title:r.title,section:r.approved_category_slugs![0]!};}),ordered});
 it("picks come from the page's own catalogue: similar to what she looked at, never a not-featured product",()=>{
  const picks=picksFor({rows:ROWS,viewed:["blender-hand"],memory:memory(["blender-hand"])});
  expect(slugs(picks)).toEqual(["blender-big","blender-quiet","blender-soup"]);expect(slugs(picks)).not.toContain("blender-off");
  expect(picks.every(x=>ROWS.includes(x))).toBe(true);
 });
 it("a product that left the catalogue is no pick, but still a reason (its name was kept in the browser)",()=>{
  const now=ROWS.filter(r=>r.slug!=="blender-hand");
  expect(slugs(picksFor({rows:now,viewed:["blender-hand"],memory:memory(["blender-hand"])}))).toEqual(["blender-big","blender-quiet","blender-soup"]);
  // Looked at, but nothing was written down about it (an older list): it cannot be a reason.
  expect(picksFor({rows:now,viewed:["blender-hand"],memory:memory([])})).toEqual([]);
 });
 it("never a product in the cart or already on the page, never one she ordered",()=>{
  const m=memory(["blender-hand","fan-desk"],["blender-soup"]);
  const picks=slugs(picksFor({rows:ROWS,viewed:["blender-hand","fan-desk"],memory:m,skip:new Set(["id-fan-stand"])}));
  expect(picks).toEqual(["blender-big","fan-hand","blender-quiet"]);
  // Not the ordered one, not the one beside the shelf, and not what she looked at («شاهدتها مؤخّرًا» has those).
  for(const never of ["blender-soup","fan-stand","blender-hand","fan-desk"])expect(picks).not.toContain(never);
  // What she ordered is a reason, never a pick.
  expect(slugs(picksFor({rows:ROWS,viewed:[],memory:memory([],["fan-desk"])}))).toEqual(["fan-hand","fan-stand"]);
 });
 it("at most four, one from each reason in turn; fewer than two good picks is no shelf",()=>{
  const both=picksFor({rows:ROWS,viewed:["fan-desk","blender-hand"],memory:memory(["fan-desk","blender-hand"])});
  expect(slugs(both)).toEqual(["fan-hand","blender-big","fan-stand","blender-quiet"]);
  // A lamp resembles nothing here: one product is not a shelf, and nothing unrelated fills it.
  expect(picksFor({rows:ROWS,viewed:["lamp"],memory:memory(["lamp"])})).toEqual([]);
  expect(picksFor({rows:ROWS,viewed:[],memory:memory([])})).toEqual([]);expect(picksFor({rows:[],viewed:["lamp"],memory:memory(["lamp"])})).toEqual([]);
 });
});

describe("picked for you: only the two lists, and nothing leaves the browser",()=>{
 it("the code reads no address, no country lookup and no cart of another visit, and sends no event",()=>{
  for(const file of ["src/lib/store/picks.ts","src/components/store/PicksForYou.tsx"]){
   const code=readFileSync(file,"utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,"");
   for(const never of ["fetch(","visitor-country","navigator","track(","sendBeacon","XMLHttpRequest","cookie","geo","data-placement","attribution","shop-cart"])expect(code,file+" holds "+never).not.toContain(never);
  }
 });
 it("the same lists give the same shelf whatever else the browser holds",()=>{
  answer("granted");see("blender-hand");
  const first=slugs(picksFor({rows:ROWS,viewed:readViewed("sa"),memory:readPickMemory("sa")}));
  window.localStorage.setItem("yawmiyati.country.v1","eg");window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{kind:"item",listing_id:"id-fan-desk",slug:"fan-desk",title:"x",quantity:1}]}));
  expect(slugs(picksFor({rows:ROWS,viewed:readViewed("sa"),memory:readPickMemory("sa")}))).toEqual(first);
 });
 it("what is kept: a short list per store, each store its own",()=>{
  answer("granted");
  for(let i=0;i<30;i++){rememberSeen("sa",p("x"+i,"رف خشبي رقم "+i,"home"));rememberOrdered("sa",["o"+i]);}
  const kept=readPickMemory("sa");
  expect(kept.seen).toHaveLength(12);expect(kept.seen[0]!.slug).toBe("x29");expect(kept.ordered).toHaveLength(24);expect(kept.ordered[0]).toBe("o29");
  expect(readPickMemory("ae")).toEqual({seen:[],ordered:[]});
  expect(Object.keys(JSON.parse(window.localStorage.getItem(PICKS)!)).sort()).toEqual(["ordered","seen"]);
  expect(Object.keys(kept.seen[0]!).sort()).toEqual(["section","slug","title"]);
 });
});

describe("picked for you: nothing from health or personal care",()=>{
 it("the two sections, the hair-removal part of beauty, and the words of a title",()=>{
  expect(PRIVATE_SECTIONS).toEqual(["wellness","grooming"]);
  for(const slug of ["massage-neck","shaver-a","epilator-a"])expect(privateProduct(ROWS.find(r=>r.slug===slug)!),slug).toBe(true);
  for(const title of ["حزام تصحيح القوام","مشد للبطن","ملابس داخلية قطنية","جهاز مساج محمول","شاي للتنحيف","فوط صحية ليلية","وسادة للحوامل","حفاضات للكبار","كأس الحيض","جهاز قياس ضغط الدم","كريم إزالة الشعر","حمالة صدر رياضية","ميزان الجسم الرقمي"])
   expect(privateProduct({title,approved_category_slugs:["home"]}),title).toBe(true);
  for(const title of ["خلاط يدوي للعصير","حامل جوال للسيارة","هدية للأم: طقم أكواب","سلسلة مفاتيح معدنية","ميزان مطبخ رقمي","مروحة مكتب هادئة","منظّم أدراج"])
   expect(privateProduct({title,approved_category_slugs:["home"]}),title).toBe(false);
 });
 it("such a product is never a pick, even beside its like",()=>{
  const all={seen:ROWS.map(r=>({slug:r.slug,title:r.title,section:r.approved_category_slugs![0]!})),ordered:[]};
  const picks=picksFor({rows:ROWS,viewed:["blender-hand","fan-desk","massage-neck","shaver-a","epilator-a"],memory:all,limit:50});
  expect(slugs(picks).sort()).toEqual(["blender-big","blender-quiet","blender-soup","fan-hand","fan-stand"]);expect(picks.filter(privateProduct)).toEqual([]);
 });
 it("looking at one or ordering one is never a reason, and it is not written down",()=>{
  answer("granted");see("massage-neck");see("shaver-a");see("epilator-a");
  expect(readPickMemory("sa").seen).toEqual([]);
  rememberOrdered("sa",["massage-back","posture"],[{slug:"massage-back",title:"جهاز تدليك الظهر"},{slug:"posture",title:"حزام تصحيح القوام"}]);
  expect(readPickMemory("sa").ordered).toEqual([]);
  // The products are on the page, with their like beside them: still no shelf.
  expect(picksFor({rows:ROWS,viewed:readViewed("sa"),memory:readPickMemory("sa")})).toEqual([]);
  expect(picksFor({rows:ROWS,viewed:[],memory:{seen:[],ordered:["massage-neck","shaver-a","epilator-a"]}})).toEqual([]);
  // A product first written down, then moved to such a section: its line goes with the next look.
  rememberSeen("sa",p("pillow","وسادة رقبة للسفر","home"));expect(readPickMemory("sa").seen).toHaveLength(1);
  rememberSeen("sa",p("pillow","وسادة رقبة للسفر","wellness"));expect(readPickMemory("sa").seen).toEqual([]);
  // A page that does not know its product's section cannot tell: nothing is written.
  rememberSeen("sa",{slug:"mystery",title:"منتج بلا قسم"});expect(readPickMemory("sa").seen).toEqual([]);
 });
});

describe("picked for you: the words and the one switch to forget",()=>{
 it("one heading, one quiet line, one quiet button; never the name of what she saw or bought",()=>{
  answer("granted");see("fan-desk");rememberOrdered("sa",["lamp"]);
  const {container}=render(<PicksForYou market="sa" rows={ROWS.filter(r=>r.slug!=="fan-desk")} where="home"/>);
  const copy=shopCopy("sa"),box=shelf(container)!;
  expect(box).not.toBeNull();
  expect([...box.querySelectorAll("h2")].map(h=>h.textContent)).toEqual(["مختارات لك"]);
  const tiles=[...box.querySelectorAll("[data-product-tile]")];
  expect(tiles.map(t=>t.getAttribute("data-slug"))).toEqual(["fan-hand","fan-stand"]);
  const words=box.cloneNode(true) as HTMLElement;words.querySelectorAll("[data-product-tile]").forEach(t=>t.remove());
  expect(words.textContent).toBe(copy.picksTitle+copy.picksHint+copy.picksForget);
  expect(box.textContent).not.toContain("مروحة مكتب");expect(box.textContent).not.toContain("مصباح");
  // The look: photos in the one frame, no second strong button, no placement name for the measuring tools.
  expect(box.querySelectorAll(".ym-photo")).toHaveLength(2);expect(box.querySelector(".btn-primary")).toBeNull();expect(box.querySelector("[data-placement]")).toBeNull();
  expect(box.querySelector("[data-picks-forget]")!.className).toContain("btn-link");
 });
 it("the same words in all five stores, in the general address, and no word for a saving",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){const c=shopCopy(m);
   expect([c.picksTitle,c.picksHint,c.picksForget]).toEqual(["مختارات لك","من المنتجات التي شاهدتها في هذا المتصفح.","نسيان مختاراتي"]);
   expect(c.picksTitle+c.picksHint+c.picksForget).not.toMatch(/وفّر|توفير|خصم|تخفيض|اشتريت|طلبتِ|شاهدتِ/);}
 });
 it("the switch empties what was looked at and what was ordered, and the shelf goes at once, wherever it stands",()=>{
  answer("granted");see("fan-desk");see("blender-hand");rememberOrdered("sa",["lamp"]);see("fan-desk","ae");
  homeRead.mockReturnValue({state:"ready",rows:ROWS});
  const home=render(<PicksForYou market="sa" rows={ROWS} where="home"/>),cart=render(<PicksForYou market="sa" where="cart"/>);
  expect(shelf(home.container)).not.toBeNull();expect(shelf(cart.container)).not.toBeNull();
  act(()=>{fireEvent.click(home.container.querySelector("[data-picks-forget]")!);});
  expect(home.container.innerHTML).toBe("");expect(cart.container.innerHTML).toBe("");
  expect(window.localStorage.getItem(VIEWED)).toBeNull();expect(window.localStorage.getItem(PICKS)).toBeNull();
  expect(readViewed("sa")).toEqual([]);expect(readPickMemory("sa")).toEqual({seen:[],ordered:[]});
  // Her answer to the measuring question is not touched, nor another store's list.
  expect(window.localStorage.getItem(CONSENT)).toBe("granted");expect(readViewed("ae")).toEqual(["fan-desk"]);
  forgetPicks("ae");expect(readViewed("ae")).toEqual([]);
 });
 it("the privacy page says it, right after the measuring paragraph, with the shelf's own words",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){
   const groups=pageCopy(m).privacyGroups as readonly (readonly [string,string])[],at=groups.findIndex(g=>g[0]==="قياس التصفّح"),copy=shopCopy(m);
   expect(at).toBeGreaterThanOrEqual(0);expect(groups[at+1]![0]).toBe(copy.picksTitle);
   const text=groups[at+1]![1];
   for(const part of ["«"+copy.picksTitle+"»","«"+copy.picksForget+"»","بعد موافقتك","هذا المتصفح وحده","دون أن يرسل القائمتين إلينا","«"+copy.sectionNames["wellness"]+"»","«"+copy.sectionNames["grooming"]+"»"])expect(text,part).toContain(part);
  }
 });
});
