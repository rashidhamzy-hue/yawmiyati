// The kinds of product page a shopper from an advertisement can land on, as fixtures (product page session, 27 Dec 2026).
//   node scripts/local-shop/make-case-fixtures.mjs        writes fixtures-cases/ (git-ignored) from fixtures/ and the pages in
//                                                         docs/handoff/session-22 (real page texts, same store)
//   FIXTURES=fixtures-cases … node scripts/local-shop/mock-supabase.mjs
// Every store gets the same ten addresses, /<store>/p/case-…: one picture, a video, a set, colours, a quantity price, a very
// long title, no specifications, a product above the free-delivery amount, a heated knee massager, and one out of stock;
// case-moved answers 301 and case-gone 410.
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
const here=dirname(fileURLToPath(import.meta.url)),from=join(here,"fixtures"),out=join(here,"fixtures-cases"),pages=join(here,"../../docs/handoff/session-22");
const json=p=>JSON.parse(readFileSync(p,"utf8")),save=(name,v)=>writeFileSync(join(out,name),JSON.stringify(v));
const uuid=s=>{const h=createHash("md5").update(s).digest("hex");return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;};
if(existsSync(out))rmSync(out,{recursive:true});
mkdirSync(out);cpSync(from,out,{recursive:true});
const set=json(join(from,"public_product_page.eg.2-tier-dish-rack-with-8-piece-steel-plates-18278.json"));
const VIDEO=json(join(from,"public_product_page.sa.108-herbs-indian-hair-oil-250ml-16132.json")).videos;
const PICTURE=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpe?g|png|webp)$/;
const STEP={sa:500,ae:500,om:100,eg:1000,iq:500_000};
for(const m of ["sa","ae","om","eg","iq"]){
 const all=readdirSync(pages).filter(f=>new RegExp(`^${m}-\\d+\\.json$`).test(f)).sort().flatMap(f=>json(join(pages,f))).filter(r=>r.decision==="in"&&r.page&&r.picture?.parts?.length&&r.price_minor);
 const rows=json(join(from,`public_catalog.${m}.0.json`)),T=json(join(from,`public_store_offers.${m}.json`)).free_delivery.threshold_minor,round=v=>Math.round(v/STEP[m])*STEP[m];
 const used=new Set(),pick=test=>{const r=all.find(x=>!used.has(x.id)&&test(x))??all.find(x=>!used.has(x.id));used.add(r.id);return r;};
 const photos=r=>[...new Set([...r.picture.parts.map(p=>p.photo),...(r.gallery??[]).map(g=>typeof g==="string"?g:g.photo)])].filter(x=>PICTURE.test(x??""));
 const under=r=>r.price_minor<T*0.6;
 const longest=[...all].sort((a,b)=>b.page.title.length-a.page.title.length)[0];
 const seen=all.filter(r=>photos(r).length),knee=seen.find(r=>/ركبة/.test(r.page.title)&&/تدليك|مدلك|حراري|تدفئة/.test(r.page.title))??seen.find(r=>/ركبة/.test(r.page.title))??seen.find(r=>/مدلك|تدليك/.test(r.page.title))??all[0];
 used.add(longest.id);used.add(knee.id);
 const cases={
  "one-picture":{r:pick(r=>under(r)&&photos(r).length===1),images:1},
  "video":{r:pick(r=>under(r)&&photos(r).length>=2),videos:VIDEO},
  "colours":{r:pick(r=>under(r)&&photos(r).length>=2),colours:true},
  "quantity":{r:pick(r=>under(r)&&photos(r).length>=2&&["beauty","cleaning","kitchen"].includes(r.page.category)),quantity:true},
  "long-title":{r:longest},
  "no-specs":{r:pick(r=>under(r)&&photos(r).length>=2),bare:true},
  "above-free":{r:pick(r=>r.price_minor>=T),above:true},
  "knee-massager":{r:knee},
  "out-of-stock":{r:pick(r=>under(r)&&photos(r).length>=2),gone:true},
 };
 const extra=[];
 for(const [name,c] of Object.entries(cases)){
  const slug="case-"+name,id=uuid(m+slug),p=c.r.page,imgs=photos(c.r).slice(0,c.images??6).map((x,i)=>({id:x,alt:i?p.title:c.r.picture.alt??p.title}));
  let price=c.r.price_minor;if(c.above&&price<T)price=round(T*1.3);
  const page={title:p.title,subtitle:p.subtitle??"",benefit_line:p.benefit_line??"",bullets:p.bullets??[],specs:c.bare?[]:p.specs??[],in_box:c.bare?[]:p.in_box??[],how_to_use:c.bare?[]:p.how_to_use??[],
   description:p.description??"",faq:p.faq??[],seo:{title:p.seo?.title??p.title,description:p.seo?.meta_description??""}};
  const answer={page,sale:null,bundle:[],images:imgs,market:m,videos:c.videos??[],colours:c.colours?[{slug,colour:"black",current:true},{slug:"case-video",colour:"white",current:false}]:null,
   release:"public_approved",category:p.category,listing_id:id,quantity_offers:c.quantity?[{quantity:2,price_minor:round(price*1.8)},{quantity:3,price_minor:round(price*2.5)}]:[]};
  const detail=[{listing_id:id,slug,title:p.title,description:p.description??p.title,price_minor:String(price),currency:rows[0].currency}];
  if(c.gone){save(`public_product_status.${m}.${slug}.json`,{state:"out_of_stock",listing_id:id,page:answer});continue;}
  save(`public_product_page.${m}.${slug}.json`,answer);save(`public_catalog_detail.${m}.${slug}.json`,detail);
  extra.push({...rows[0],listing_id:id,slug,title:p.title,price_minor:String(price),approved_category_slugs:[p.category],image:imgs[0].id,rank:900+extra.length,offer:!!c.quantity,kind:null,sale_price_minor:null,sale_ends_at:null,was_price_minor:null,is_new:false,trending:false});
 }
 save(`public_product_status.${m}.case-moved.json`,{state:"moved",to_slug:"case-video"});
 save(`public_product_status.${m}.case-gone.json`,{state:"gone",category:"kitchen",title:"طقم أواني مطبخ"});
 const setTitle=set.page.title+" في طقم واحد",slug="case-set",id=uuid(m+slug),price=round(T*0.7);
 save(`public_product_page.${m}.${slug}.json`,{...set,market:m,listing_id:id,page:{...set.page,title:setTitle,seo:{title:setTitle,description:setTitle+": كل القطع في علبة واحدة، بسعر واحد للطقم كله."}}});
 save(`public_catalog_detail.${m}.${slug}.json`,[{listing_id:id,slug,title:setTitle,description:set.page.description,price_minor:String(price),currency:rows[0].currency}]);
 extra.push({...rows[0],listing_id:id,slug,title:setTitle,price_minor:String(price),approved_category_slugs:["kitchen"],image:set.images[0].id,rank:950,offer:false,kind:"bundle",sale_price_minor:null,sale_ends_at:null,was_price_minor:null,is_new:false,trending:false});
 // The page of rows keeps its length (the reader takes a shorter page for the last one), and the sets keep their pieces.
 const pieces=new Set((json(join(from,`public_store_offers.${m}.json`)).bundles??[]).flatMap(b=>b.items.map(i=>i.listing_id)));
 const daily=new Set((json(join(from,`public_daily_offers.${m}.json`))?.offers??[]).map(o=>o.listing_id));
 let drop=rows.length+extra.length>100?rows.length+extra.length-100:0;
 const kept=[...rows].reverse().filter(r=>pieces.has(r.listing_id)||daily.has(r.listing_id)||drop--<=0).reverse();
 save(`public_catalog.${m}.0.json`,[...kept,...extra]);
 console.log(m,kept.length+extra.length,Object.entries(cases).map(([n,c])=>n+":"+c.r.id).join(" "));
}
