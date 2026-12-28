import {describe,expect,it} from "vitest";
import {pictureSize,readIds,report,markdown,PER_STORE,type Source} from "../../scripts/best-pages";

// scripts/best-pages.ts with made-up products and ids: the owner gives the real list later.
const L=(n:number)=>`0000000${n}-0000-4000-8000-000000000000`,img=(n:number)=>({id:`1111111${n}-2222-3333-4444-555555555555.jpg`,alt:"المنتج على الطاولة "+n});
const good={market:"sa",release:"public_approved",category:"kitchen",listing_id:L(1),images:[img(1),img(2),img(3)],videos:["aaaaaaaa-1111-2222-3333-444444444444.mp4"],quantity_offers:[{quantity:2,price_minor:15000}],bundle:[],
 page:{title:"خفاقة حليب كهربائية صغيرة",benefit_line:"رغوة ناعمة في ثوانٍ.",description:"وصف",bullets:["سهلة التنظيف","خفيفة في اليد","تعمل بالبطارية"],specs:[{label:"الطول",value:"21 سم"}],faq:[1,2,3].map(n=>({q:"سؤال "+n,a:"جواب "+n}))}};
const poor={...good,listing_id:L(2),images:[{...img(1),alt:"منظم"}],videos:[],quantity_offers:[],page:{title:"منظم",benefit_line:"",bullets:["منظم","ب".repeat(90)],specs:[{label:"اللون",value:"أسود"}],faq:[]}};
const pages:Record<string,unknown>={"good-101":good,"poor-102":poor,"broken-103":{release:"draft"}};
const from:Source={catalogue:async()=>Object.keys(pages).map((slug,i)=>({slug,listing_id:L(i+1),title:"بطاقة"})),page:async(_s,slug)=>pages[slug]};
const PNG=(w:number,h:number)=>{const b=new Uint8Array(33);b.set([0x89,0x50,0x4e,0x47]);const v=new DataView(b.buffer);v.setUint32(16,w);v.setUint32(20,h);return b;};

describe("best pages",()=>{
 it("reads an id as an address, a listing id or the number at the address's end, and names every weak point",async()=>{
  const rows=await report([["sa",["good-101",L(2),"103","999"]]],from);
  expect(rows[0]).toMatchObject({slug:"good-101",weak:[]});
  expect(rows[1]!.weak.map(w=>w.check)).toEqual(["main_picture","gallery","title","benefits","benefits","benefits","benefits","figures","video","offers","questions"]);
  expect(rows[2]!.weak[0]!.says).toContain("could not be read");expect(rows[3]).toMatchObject({slug:null,weak:[{check:"sale"}]});
  const text=markdown(rows,false);expect(text).toContain("4 products, 1 with nothing to improve");expect(text).toContain("/sa/p/poor-102");expect(text).toContain("no size or figure");
 });
 it("says when the main picture is small or cannot be read",async()=>{
  const small=await report([["sa",["101"]]],{...from,picture:async()=>pictureSize(PNG(400,900))});expect(small[0]!.weak).toEqual([{check:"main_picture",says:"main picture is 400 x 900 px, under 500 px"}]);
  expect((await report([["sa",["101"]]],{...from,picture:async()=>null}))[0]!.weak[0]!.says).toContain("could not be read");
  expect(pictureSize(new Uint8Array([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,17,8,3,32,2,88,3,0,0,0,0]))).toEqual({width:600,height:800});
 });
 it("takes twenty ids per store, each once, and refuses anything else",()=>{
  expect(readIds({sa:["1","1"," 2 "],iq:[]})).toEqual([["sa",["1","2"]],["iq",[]]]);
  expect(()=>readIds({sa:Array.from({length:PER_STORE+1},(_,i)=>String(i))})).toThrow(/at most 20/);expect(()=>readIds({xx:[]})).toThrow(/unknown store/);expect(()=>readIds({sa:[1]})).toThrow();expect(()=>readIds([])).toThrow();
 });
});
