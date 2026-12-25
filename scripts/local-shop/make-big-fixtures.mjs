// A big catalogue for scale work, generated from the small real fixtures (README.md beside this file).
//   node scripts/local-shop/make-big-fixtures.mjs            3,200 products per store into scripts/local-shop/fixtures-big/
//   node scripts/local-shop/make-big-fixtures.mjs 6000       another size
//   node scripts/local-shop/make-big-fixtures.mjs 3200 /tmp/somewhere   another folder
// The folder is git-ignored: commit this generator, never its output. Nothing here reads the database or the network,
// and the same arguments always give the same files (a seeded generator, no clock).
//
// What it writes per store:
//   public_catalog.<store>.json      the WHOLE catalogue in one file, in the real function's order (slug, listing id);
//                                    the stand-in pages it by p_limit / p_offset (FIXTURES=fixtures-big).
//   the store's other public answers copied from fixtures/ (offers, daily offers, delivery facts, the real product pages).
//   big.<store>.json                 a summary: counts per section and sub-section, handy slugs for a speed run.
// A generated product has no page file: the stand-in derives its page and detail from one of the store's real pages.
//
// The real fixture products stay in the catalogue unchanged (their pages, offers and daily offers keep working).
// Generated titles recombine the product type of a real title of the SAME section with a colour, material, size,
// piece count or place of use, so search and the sub-section rules (src/lib/store/sub-sections.ts) have real work.
import {createHash} from "node:crypto";
import {copyFileSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {dirname,isAbsolute,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const here=dirname(fileURLToPath(import.meta.url));
const N=Number(process.argv[2]||3200);
if(!Number.isInteger(N)||N<300||N>10_000){console.error("size: a whole number from 300 to 10000 (the store's own limit)");process.exit(1);}
const out=process.argv[3]?(isAbsolute(process.argv[3])?process.argv[3]:resolve(process.argv[3])):join(here,"fixtures-big");
const src=join(here,"fixtures");
const STORES=["sa","ae","om","eg","iq"];
// Share of the catalogue per section. Three sections pass 500 at 3,200; grooming stays below 3 (not listed); the
// opened categories (tools, car) are present but small. Each store shifts the shares a little so no two are alike.
const SHARE={kitchen:.22,home:.20,beauty:.17,organize:.09,cleaning:.08,appliances:.075,kids:.06,wellness:.05,tools:.03,car:.025};
const SMALL={section:"grooming",count:2};
const STEP={sa:1000,ae:1000,eg:1000,om:500,iq:500_000};

const rng=seed=>{let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
const hashInt=s=>parseInt(createHash("md5").update(s).digest("hex").slice(0,8),16);
const uuid=s=>{const h=createHash("md5").update(s).digest("hex");return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const read=name=>JSON.parse(readFileSync(join(src,name),"utf8"));

const COLOURS=[["باللون الأسود","black"],["باللون الأبيض","white"],["باللون الرمادي","grey"],["باللون البيج","beige"],["باللون الأزرق","blue"],["باللون الوردي","pink"],["باللون الأخضر","green"],["باللون الذهبي","gold"],["باللون الفضي","silver"],["باللون البني","brown"]];
const MATERIALS={
 kitchen:[["من الستانلس ستيل","steel"],["من الزجاج المقاوم للحرارة","glass"],["من السيليكون","silicone"],["من الخشب الطبيعي","wood"],["من البلاستيك المقوى","plastic"],["من السيراميك","ceramic"]],
 home:[["من الخشب الطبيعي","wood"],["من المعدن المطلي","metal"],["من القماش المبطن","fabric"],["من البلاستيك المقوى","plastic"],["من الألومنيوم","aluminium"]],
 organize:[["من المعدن المطلي","metal"],["من البلاستيك الشفاف","clear"],["من القماش القابل للطي","fabric"],["من الخيزران","bamboo"]],
 cleaning:[["من الألياف الدقيقة","microfibre"],["من السيليكون","silicone"],["من البلاستيك المقوى","plastic"]],
 kids:[["من البلاستيك الآمن","plastic"],["من القماش الناعم","fabric"],["من الخشب الطبيعي","wood"]],
 tools:[["من الفولاذ المقوى","steel"],["من الألومنيوم","aluminium"]],
 car:[["من الجلد الصناعي","leather"],["من البلاستيك المقوى","plastic"],["من الألومنيوم","aluminium"]],
};
const SIZES={
 kitchen:[["بسعة 1 لتر","1l"],["بسعة 2 لتر","2l"],["بسعة 5 لترات","5l"],["مقاس 24 سم","24cm"],["مقاس 28 سم","28cm"],["بحجم كبير","large"]],
 home:[["مقاس 30 سم","30cm"],["مقاس 40 سم","40cm"],["مقاس 60 سم","60cm"],["بحجم صغير","small"],["بحجم كبير","large"],["بطول 2 متر","2m"]],
 beauty:[["بسعة 50 مل","50ml"],["بسعة 100 مل","100ml"],["بسعة 250 مل","250ml"],["بحجم السفر","travel"]],
 organize:[["بثلاثة أرفف","3-tier"],["بأربعة أرفف","4-tier"],["بخمسة أرفف","5-tier"],["مقاس 40 سم","40cm"],["بحجم كبير","large"]],
 cleaning:[["بسعة 500 مل","500ml"],["بسعة 1 لتر","1l"],["بذراع طولها 120 سم","120cm"]],
 appliances:[["بقدرة 800 واط","800w"],["بقدرة 1200 واط","1200w"],["بثلاث سرعات","3-speed"],["ببطارية قابلة للشحن","rechargeable"],["بحجم صغير","compact"]],
 kids:[["من عمر 3 سنوات","age3"],["من عمر 6 أشهر","6m"],["بحجم كبير","large"]],
 wellness:[["بخمسة مستويات","5-level"],["بثلاثة أوضاع","3-mode"],["ببطارية قابلة للشحن","rechargeable"]],
 tools:[["بطول 5 أمتار","5m"],["مقاس 10 مم","10mm"],["بحجم صغير","compact"]],
 car:[["بطول 2 متر","2m"],["بمقاس عام","universal"],["بمنفذين للشحن","2-port"]],
 grooming:[["ببطارية قابلة للشحن","rechargeable"]],
};
const PIECES=[["قطعتان","2pcs"],["3 قطع","3pcs"],["4 قطع","4pcs"],["6 قطع","6pcs"],["12 قطعة","12pcs"]];
const USES={
 kitchen:[["للمطبخ","kitchen"],["للرحلات","camping"],["للقهوة والشاي","coffee-tea"]],
 home:[["لغرفة النوم","bedroom"],["لغرفة الجلوس","living-room"],["للمكتب","office"],["للحديقة","garden"],["للرحلات","camping"]],
 beauty:[["للبشرة الجافة","dry-skin"],["للشعر","hair"],["للوجه","face"],["للجسم","body"]],
 organize:[["للمطبخ","kitchen"],["للحمام","bathroom"],["للخزانة","closet"],["للمكتب","office"]],
 cleaning:[["للمطبخ","kitchen"],["للحمام","bathroom"],["للأرضيات","floors"],["للزجاج والنوافذ","windows"]],
 appliances:[["للمنزل","home"],["للمكتب","office"],["للسفر","travel"]],
 kids:[["للأطفال","kids"],["للرضّع","baby"]],
 wellness:[["للرقبة والكتفين","neck"],["للظهر","back"],["للقدمين","feet"],["للمنزل","home"]],
 tools:[["للمنزل","home"],["للسيارة","car"]],
 car:[["للسيارة","car"]],
 grooming:[["للرجال","men"]],
};
// Product types for the two opened sections where a store's fixture holds too few titles to recombine.
const EXTRA_HEADS={
 tools:[["طقم مفكات متعدد الرؤوس","screwdriver-set"],["كماشة متعددة الاستخدامات","pliers"],["دريل لاسلكي","cordless-drill"],["شريط قياس","tape-measure"],["مفتاح ربط قابل للتعديل","adjustable-wrench"],["صندوق عدة","tool-box"],["ميزان ماء","spirit-level"],["مسدس سيليكون","caulking-gun"]],
 car:[["حامل جوال للسيارة","car-phone-holder"],["مكنسة سيارة لاسلكية","car-vacuum"],["كاميرا داش كام للسيارة","car-dash-cam"],["غطاء مقود السيارة","steering-wheel-cover"],["منظم مقعد السيارة","car-seat-organizer"],["معطر جو للسيارة","car-air-freshener"],["مضخة هواء لإطارات السيارة","car-tyre-inflator"],["شاحن سيارة سريع","car-charger"]],
 grooming:[["ماكينة حلاقة رجالية","mens-shaver"],["طقم عناية باللحية","beard-kit"]],
};
const STOP=new Set(["مع","من","على","في","الى","إلى","عن","ذات","ذو","يعمل","تعمل","قابل","قابلة","متعدد","متعددة","لا","دون","بدون"]);
/** The product type of a real title: its first words, cut before the first attribute (a number, «مع», «بـ…», a comma). */
function headOf(title){
 const words=title.split(/\s+/),head=[];
 for(const raw of words){
  const w=raw.replace(/[،,:؛\-–]+$/u,"");
  if(head.length>=1&&(/^[\d٠-٩]/.test(w)||STOP.has(w)||/^ب(?!ا[بحخ]|ي[تض]|ط[اي]|ل[ا]|خ[او]|ر[او]|ود|ن[كد])\S{2,}/u.test(w)||w==="-"||w==="و"))break;
  if(!w)break;
  head.push(w);
  if(raw!==w||head.length>=4)break;
 }
 return head.join(" ");
}
const stem=slug=>slug.replace(/-\d+$/,"").split("-").filter(p=>!/^\d/.test(p)).slice(0,4).join("-")||"item";

function build(store,allHeads){
 const real=[...read(`public_catalog.${store}.0.json`),...(store==="sa"?read("public_catalog.sa.100.json"):[])];
 const rand=rng(hashInt("big:"+store+":"+N));
 const pick=list=>list[Math.floor(rand()*list.length)];
 const currency=real[0].currency,step=STEP[store];
 // Section targets: the shares, shifted per store, and one section kept below the listing threshold of 3.
 const shares=Object.entries(SHARE).map(([s,v])=>[s,v*(0.8+0.4*rand())]);
 const total=shares.reduce((n,[,v])=>n+v,0);
 const target=Object.fromEntries(shares.map(([s,v])=>[s,Math.round(v/total*(N-SMALL.count))]));
 target[SMALL.section]=SMALL.count;
 const have={};for(const r of real){const s=r.approved_category_slugs?.[0];if(s)have[s]=(have[s]??0)+1;}
 // The small section keeps at most 2 of the real rows (the others are left out so the section really is below 3).
 let kept=0;
 const rows=real.filter(r=>r.approved_category_slugs?.[0]!==SMALL.section||++kept<=SMALL.count).map(r=>({...r}));
 const titles=new Set(rows.map(r=>r.title)),slugs=new Set(rows.map(r=>r.slug));
 const heads={};
 for(const r of real){const s=r.approved_category_slugs?.[0],h=headOf(r.title);if(s&&h)(heads[s]??=[]).push({head:h,stem:stem(r.slug),price:Number(r.price_minor)});}
 let serial=30_000;
 for(const [section,want] of Object.entries(target)){
  let need=want-Math.min(have[section]??0,section===SMALL.section?SMALL.count:Infinity);
  // Too few real titles of this section in this store: borrow the other stores' product types, then the built-in ones.
  const medianPrice=[...real.map(r=>Number(r.price_minor))].sort((a,b)=>a-b)[real.length>>1];
  let pool=heads[section]??[];
  if(pool.length<6)pool=[...pool,...(allHeads[section]??[]).map(h=>({...h,price:medianPrice})),...(EXTRA_HEADS[section]??[]).map(([head,st])=>({head,stem:st,price:medianPrice}))];
  let guard=0;
  while(need>0&&guard++<need*40+2000){
   const from=pick(pool),parts=[from.head],slugParts=[from.stem];
   const add=list=>{if(list?.length){const [ar,en]=pick(list);parts.push(ar);slugParts.push(en);}};
   // One to three attributes, in a natural order: use, material, size, colour, then a piece count after a comma.
   const roll=rand();
   if(roll<0.45)add(USES[section]);
   if(rand()<0.45)add(MATERIALS[section]);
   if(rand()<0.55)add(SIZES[section]);
   if(rand()<0.5||parts.length===1)add(COLOURS);
   let title=parts.join(" ");
   if(rand()<0.22){const [ar,en]=pick(PIECES);title+="، "+ar;slugParts.push(en);}
   if(titles.has(title)||title.length>160)continue;
   const slug=slugParts.join("-").slice(0,150)+"-"+(serial++);
   if(slugs.has(slug))continue;
   titles.add(title);slugs.add(slug);
   const factor=0.55+rand()*1.25,base=from.price;
   const price=Math.max(step,Math.round(base*factor/step)*step+(base%step===0?0:base%step-step));
   const offer=rand()<0.3,sale=!offer&&rand()<0.04,priceFinal=price>0?price:step;
   const included=rand()<0.02;
   rows.push({listing_id:uuid("listing:"+store+":"+slug),slug,title,price_minor:String(priceFinal),currency,
    approved_category_slugs:[section],category_release:"owner_approved",image:`studio-${uuid("picture:"+store+":"+slug)}.jpg`,
    rank:null,kind:rand()<0.02?"bundle":null,offer,
    sale_price_minor:sale?Math.max(step/2,Math.round(priceFinal*0.85/(step/2))*(step/2)):null,sale_ends_at:sale?"2099-01-01T00:00:00Z":null,
    was_price_minor:sale&&rand()<0.5?priceFinal:null,
    free_delivery:rand()<0.35,delivery_included:included,is_new:rand()<0.06,trending:rand()<0.05,
    ...(rand()<0.04?{not_featured:true}:{})});
   need--;
  }
  if(need>0)console.warn(`[big] ${store}/${section}: ${need} short (not enough distinct titles)`);
 }
 // A sale price must really be lower than the price (the storefront drops it otherwise).
 for(const r of rows)if(r.sale_price_minor!==null&&r.sale_price_minor!==undefined&&!(r.sale_price_minor<Number(r.price_minor))){r.sale_price_minor=null;r.sale_ends_at=null;r.was_price_minor=null;}
 // Ranks: one merchandising order over the whole store (1 = strongest pick); about 3% of generated rows have none.
 // The real rows keep their order among themselves and are spread through the first third.
 const order=rows.map((r,i)=>({r,i,key:r.rank!==null&&r.rank!==undefined?rand()*0.33:rand()})).sort((a,b)=>a.key-b.key);
 let rank=1;for(const o of order)o.r.rank=o.i>=real.length&&rand()<0.03?null:rank++;
 // The real function's order: slug, then listing id.
 rows.sort((a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:a.listing_id<b.listing_id?-1:1);
 return rows;
}

mkdirSync(out,{recursive:true});
// Product types of every store, by section, for the stores whose own fixture is thin in a section.
const allHeads={};
for(const store of STORES)for(const r of [...read(`public_catalog.${store}.0.json`),...(store==="sa"?read("public_catalog.sa.100.json"):[])]){
 const s=r.approved_category_slugs?.[0],h=headOf(r.title);if(s&&h)(allHeads[s]??=[]).push({head:h,stem:stem(r.slug)});
}
for(const store of STORES){
 const rows=build(store,allHeads);
 writeFileSync(join(out,`public_catalog.${store}.json`),JSON.stringify(rows));
 for(const f of readdirSync(src))if(new RegExp(`^public_(store_offers|daily_offers|market_facts|product_page|catalog_detail)\\.${store}\\.`).test(f))copyFileSync(join(src,f),join(out,f));
 const count={};for(const r of rows)count[r.approved_category_slugs[0]]=(count[r.approved_category_slugs[0]]??0)+1;
 const sections=Object.entries(count).sort((a,b)=>b[1]-a[1]);
 const inSection=s=>rows.filter(r=>r.approved_category_slugs[0]===s&&r.image.startsWith("studio-")&&r.rank);
 const summary={store,size:rows.length,sections:Object.fromEntries(sections),largest:sections[0][0],
  small:sections.filter(([,n])=>n>=3).at(-1)[0],belowThree:sections.filter(([,n])=>n<3).map(([s])=>s),
  generatedProduct:inSection(sections[0][0])[0].slug,generatedOfferProduct:(rows.find(r=>r.offer&&r.image.startsWith("studio-"))??rows[0]).slug,
  flags:Object.fromEntries(["is_new","trending","offer","free_delivery","delivery_included","not_featured"].map(k=>[k,rows.filter(r=>r[k]===true).length]).concat([["sale",rows.filter(r=>r.sale_price_minor).length],["bundle",rows.filter(r=>r.kind==="bundle").length],["no_rank",rows.filter(r=>r.rank===null).length]])),
  bytes:Buffer.byteLength(JSON.stringify(rows))};
 writeFileSync(join(out,`big.${store}.json`),JSON.stringify(summary,null,1));
 console.log(`[big] ${store}: ${rows.length} products, ${(summary.bytes/1e6).toFixed(2)} MB, sections ${sections.map(([s,n])=>s+" "+n).join(", ")}`);
}
console.log("[big] written to "+out+"  (serve it: FIXTURES="+out+" LOCAL_PICTURES=1 node scripts/local-shop/mock-supabase.mjs)");
