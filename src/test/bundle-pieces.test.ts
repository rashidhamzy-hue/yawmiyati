import {describe,expect,it} from "vitest";
import {bundleKinds,bundlePieces} from "@/lib/store/bundle-pieces";
import {galleryImages} from "@/components/store/ReleasedProductPage";

describe("a set counts real pieces, never its packaging",()=>{
 it("a brush with its gift box is one piece; a pack of 3 is three; two different pieces are a set",()=>{
  expect(bundlePieces([{name:"فرشاة تصفيف حرارية",quantity:1},{name:"صندوق هدية",quantity:1}])).toBe(1);
  expect(bundlePieces([{name:"علبة الهدية",quantity:1},{name:"جهاز",quantity:1}])).toBe(1);
  expect(bundlePieces([{name:"شامبو صبغة",quantity:3}])).toBe(3);
  expect(bundlePieces([{name:"مشط",quantity:1},{name:"شامبو",quantity:1}])).toBe(2);
  expect(bundlePieces([{name:"حقيبة سفر",quantity:1},{name:"مشط",quantity:1}])).toBe(2); // a travel bag is a piece
  expect(bundlePieces([])).toBe(0);
 });
 it("a set's gallery is its own pictures; without one, its pieces' and never the gift box's",()=>{
  const a="11111111-2222-3333-4444-555555555555.jpg",b="22222222-2222-3333-4444-555555555555.jpg",c="33333333-2222-3333-4444-555555555555.png";
  const g=galleryImages({images:[{id:a,alt:"x"}],bundle:[{name:"فرشاة",quantity:1,image:b,what:null},{name:"صندوق هدية",quantity:1,image:c,what:null}]} as never,"t");
  expect(g.map(i=>i.id)).toEqual([a]);
  expect(galleryImages({images:[],bundle:[{name:"فرشاة",quantity:1,image:b,what:null},{name:"صندوق هدية",quantity:1,image:c,what:null}]} as never,"t").map(i=>i.id)).toEqual([b]);
 });
 it("a set is two or more different pieces; a pack of one product is not a set",()=>{
  expect(bundleKinds([{name:"شامبو صبغة",quantity:3}])).toBe(1);
  expect(bundleKinds([{name:"مشط",quantity:1},{name:"شامبو",quantity:2}])).toBe(2);
  expect(bundleKinds([{name:"فرشاة",quantity:1},{name:"صندوق هدية",quantity:1}])).toBe(1);
 });
});
