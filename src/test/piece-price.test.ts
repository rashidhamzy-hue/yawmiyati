import {readFileSync,readdirSync,statSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {perPiece,savingShown} from "../../supabase/functions/_shared/pricing/per-piece";
import {formatPerPiece,formatSaving} from "../lib/store/piece-price";
import type {MarketCode} from "../lib/store/markets";

/**
 * A price per piece and a saving never show a coin that does not exist (owner, 28 Dec 2026: "41,166.700" dinars a piece
 * for three in Iraq). Every total and quantity a store can have, in all five currencies.
 */
const STORES:MarketCode[]=["sa","ae","om","eg","iq"];
/** What a shown figure may look like: whole money or a half in Saudi Arabia and the UAE, one decimal in Oman per piece; no fraction in Iraq, ever. */
const PIECE:Record<MarketCode,RegExp>={sa:/^\d[\d,]*(?:\.50)?$/,ae:/^\d[\d,]*(?:\.50)?$/,eg:/^\d[\d,]*$/,om:/^\d[\d,]*(?:\.\d00?|\.\d)?$/,iq:/^\d[\d,]*(?:000|250|500|750)$/};
const figure=(s:string)=>/[\d][\d,.]*/.exec(s)![0].replace(/\.$/,"");
describe("a price per piece",()=>{
 it("the Iraqi three-piece offer reads in dinars that exist",()=>{
  const s=formatPerPiece(123_500_000,3,"iq");
  expect(figure(s)).toBe("41,250");expect(s).toContain("نحو");expect(s).toContain("للقطعة");
  expect(figure(formatPerPiece(123_000_000,3,"iq"))).toBe("41,000");expect(formatPerPiece(123_000_000,3,"iq")).not.toContain("نحو");
 });
 it.each(STORES)("%s: money that exists, never cheaper than the truth, and marked when rounded",(m)=>{
  const unit=m==="om"?100:m==="iq"?250_000:100,step=m==="iq"?250_000n:m==="sa"||m==="ae"?50n:100n;
  for(let q=2;q<=6;q++)for(let i=1;i<900;i++){
   const total=BigInt(i*unit*7+unit),p=perPiece(total,q,m);
   expect(p.minor*BigInt(q)>=total).toBe(true);expect(p.minor*BigInt(q)-total<step*BigInt(q)).toBe(true);
   expect(p.exact).toBe(p.minor*BigInt(q)===total);
   if(i%30===0)expect(figure(formatPerPiece(total,q,m)),`${total}/${q}`).toMatch(PIECE[m]);
  }
 });
});
describe("a saving",()=>{
 it("is rounded down to money that exists, and is never more than the truth",()=>{
  expect(savingShown(41_166_700n,"iq")).toBe(41_166_000n);expect(figure(formatSaving(41_166_700n,"iq"))).toBe("41,166");
  expect(savingShown(1050n,"om")).toBe(1050n);expect(savingShown(-5n,"sa")).toBe(0n);
  for(const m of STORES)for(let v=1;v<5000;v+=37){const s=savingShown(BigInt(v)*331n,m);expect(s<=BigInt(v)*331n).toBe(true);if(m==="iq")expect(s%1000n).toBe(0n);}
 });
});
it("no page divides a price or writes a saving any other way",()=>{
 const files:string[]=[];
 const walk=(d:string)=>{for(const f of readdirSync(d)){const p=d+"/"+f;if(statSync(p).isDirectory())walk(p);else if(/\.tsx?$/.test(f))files.push(p);}};
 for(const d of ["src/components/store","src/components/preview"])walk(d);
 const bad:string[]=[];
 for(const f of files){
  const s=readFileSync(f,"utf8");
  // `copy.save(…)`, `setSave(…)`, `youSave…`: the amount goes through formatSaving; "per piece" goes through formatPerPiece.
  for(const x of s.matchAll(/copy\.(?:save|setSave|addSecond)\(\s*(\w+)/g))if(x[1]!=="formatSaving")bad.push(f+": "+x[0]);
  for(const x of s.matchAll(/copy\.(?:unitEach|perPiece)\(/g))bad.push(f+": "+x[0]);
  for(const x of s.matchAll(/price_minor\)?\s*\/\s*(?:BigInt\()?[\w.]*(?:quantity|units|qty)/g))bad.push(f+": "+x[0]);
 }
 expect(bad).toEqual([]);
});
