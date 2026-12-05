import {describe,expect,it} from "vitest";
import {bundlePieces} from "@/lib/store/bundle-pieces";

describe("a set counts real pieces, never its packaging",()=>{
 it("a brush with its gift box is one piece; a pack of 3 is three; two different pieces are a set",()=>{
  expect(bundlePieces([{name:"فرشاة تصفيف حرارية",quantity:1},{name:"صندوق هدية",quantity:1}])).toBe(1);
  expect(bundlePieces([{name:"علبة الهدية",quantity:1},{name:"جهاز",quantity:1}])).toBe(1);
  expect(bundlePieces([{name:"شامبو صبغة",quantity:3}])).toBe(3);
  expect(bundlePieces([{name:"مشط",quantity:1},{name:"شامبو",quantity:1}])).toBe(2);
  expect(bundlePieces([{name:"حقيبة سفر",quantity:1},{name:"مشط",quantity:1}])).toBe(2); // a travel bag is a piece
  expect(bundlePieces([])).toBe(0);
 });
});
