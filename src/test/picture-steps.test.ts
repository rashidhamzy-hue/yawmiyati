import {describe,expect,it} from "vitest";
import {orderPictures,parsePictureVerdicts,picturePrompt} from "../../supabase/functions/_shared/brain/bundles";
import {NO_HONEST_PHOTO,pictureStepFaults,WEAK_PICTURE,withPictureStep} from "../../supabase/functions/_shared/brain/picture-steps";
import {adProduct} from "../../supabase/functions/_shared/pricing/ad-rule";
import {featuredOnly} from "@/lib/store/featured";

// The four picture steps (owner, 29 Dec 2026, docs/handoff/PICTURES-FOR-GOOD.md): no product is left out only because its first photo is weak.
describe("the build",()=>{
 const v=(raw:object[])=>orderPictures(parsePictureVerdicts({pictures:raw},raw.map(r=>(r as {id:string}).id))!);
 it("a clean photo always comes first, wherever Taager put it",()=>{
  const o=v([{id:"a.jpg",kind:"text",main:false,best:true,honest:true},{id:"b.jpg",kind:"clean",main:true,honest:true}]);
  expect(o.order[0]).toBe("b.jpg");expect(o.main_ok).toBe(true);expect(o.weak).toBeUndefined();
 });
 it("without one, the least decorated honest photo leads and the product is weak, not out",()=>{
  expect(v([{id:"a.jpg",kind:"promo",main:false,honest:true},{id:"b.jpg",kind:"text",main:false,honest:true},{id:"c.jpg",kind:"clean",main:false,best:true}]))
   .toEqual({order:["b.jpg","c.jpg"],dropped:["a.jpg"],needs_owner_look:true,main_ok:false,weak:true});
  expect(v([{id:"a.jpg",kind:"promo",main:false,honest:true}])).toMatchObject({order:["a.jpg"],dropped:[],weak:true});
 });
 it("a photo that is not honest never makes a product weak",()=>{
  for(const honest of [false,undefined,"true"])expect(v([{id:"a.jpg",kind:"text",main:false,best:true,honest}])).toMatchObject({main_ok:false,needs_owner_look:true});
  expect(v([{id:"a.jpg",kind:"text",main:false,best:true,honest:"true"}]).weak).toBeUndefined();
 });
 it("the picture question asks for it, and names what is never honest",()=>{
  const q=picturePrompt(["a.jpg"],"خلاط").user;
  expect(q).toContain('"honest":true|false');for(const w of ["price","medical or slimming claim","warranty badge","another shop's logo"])expect(q).toContain(w);
 });
});

describe("a prepared decision",()=>{
 const pic=(step?:unknown)=>({parts:[],step});
 it("says which step gave its picture",()=>{
  expect(pictureStepFaults({decision:"in",picture:pic(1)})).toEqual([]);expect(pictureStepFaults({decision:"in",picture:pic(2)})).toEqual([]);
  for(const s of [undefined,3,"1"])expect(pictureStepFaults({decision:"in",picture:pic(s)}).join()).toContain("picture.step");
 });
 it("step 4 is never featured, and only step 4 carries the reason",()=>{
  expect(pictureStepFaults({decision:"in",picture:pic(4)}).join()).toContain(WEAK_PICTURE);
  const r=withPictureStep({decision:"in",picture:pic(4),not_featured:false,why:["over_40_percent"]},4);
  expect(r).toMatchObject({not_featured:true,why:["over_40_percent",WEAK_PICTURE]});expect(pictureStepFaults(r)).toEqual([]);
  // A better picture later takes off its own reason only.
  expect(withPictureStep(r,2)).toMatchObject({not_featured:true,why:["over_40_percent"]});
  expect(pictureStepFaults({...r,picture:pic(2)}).join()).toContain("step 4 only");
 });
 it("cannot leave a product out for a weak photo: all four steps, and an honest reason",()=>{
  expect(pictureStepFaults({decision:"out",code:"picture"})).toHaveLength(5);
  const steps={"1":"6 photos, no video","2":"the cut-out loses the lid","3":"the product itself is cut","4":"every photo is a closed parcel"};
  expect(pictureStepFaults({decision:"out",code:"picture",picture_steps:{...steps,no_honest_photo:"weak"}}).join()).toContain("not a reason");
  for(const no_honest_photo of NO_HONEST_PHOTO)expect(pictureStepFaults({decision:"out",code:"picture",picture_steps:{...steps,no_honest_photo}})).toEqual([]);
  expect(pictureStepFaults({decision:"out",code:"medicine"})).toEqual([]);
 });
});

it("a not featured product is on no shelf and in no ad",()=>{
 expect(featuredOnly([{not_featured:true}])).toEqual([]);
 const facts={market:"sa",delivered_minor:20000,competitor_delivered_minor:20000,not_featured:true} as unknown as Parameters<typeof adProduct>[0];
 expect(adProduct(facts).reasons).toContain("not_featured");
});
