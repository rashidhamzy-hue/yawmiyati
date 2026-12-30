import fs from "node:fs";
import path from "node:path";
import {cleanup,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {OwnerOldRate} from "@/components/owner/OwnerOldRate";
import type {OwnerPages} from "@/lib/store/owner-pages-client";

afterEach(cleanup);
const root=process.cwd(),walk=(d:string):string[]=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
/** The files that work with the rate behind the prices (floors, the build's own ranking) or hold it. Everything else reads the dated rate. */
const PRICE_SIDE=new Set(["supabase/functions/_shared/brain/markets.ts","supabase/functions/_shared/brain/economics.ts","supabase/functions/_shared/brain/selection.ts",
 "supabase/functions/_shared/owner/products.ts","src/lib/store/reporting-rate.ts"]);
describe("one dollar rate (docs/handoff/DOLLAR-RATE.md)",()=>{
 it("no other file turns money into dollars with the rate of the prices, and none writes a rate of its own",()=>{
  const wrong:string[]=[];
  for(const f of [...walk(path.join(root,"src")),...walk(path.join(root,"supabase/functions"))]){
   const name=path.relative(root,f).split(path.sep).join("/");if(!/\.tsx?$/.test(f)||name.startsWith("src/test/")||PRICE_SIDE.has(name))continue;
   const text=fs.readFileSync(f,"utf8").replace(/reportPerUsd \?\? m\.perUsd/g,"").replace(/^import .*$/gm,"");
   if(/\bminorToUsd\(|\.perUsd\b|\b1_?310\b|PER_USD\s*=/.test(text))wrong.push(name);
  }
  expect(wrong).toEqual([]);
 });
 it("Home says it in one line when a rate is old, and nothing otherwise",async()=>{
  const rows=(old:string[])=>["sa","ae","om","eg","iq"].map(store=>({store,per_usd:1,as_of:"2026-12-30",price_per_usd:1,old:old.includes(store)}));
  const pages=(old:string[])=>({rates:vi.fn(async()=>rows(old))}) as unknown as OwnerPages;
  render(<OwnerOldRate pages={pages(["eg","iq"])}/>);expect((await screen.findByText(/The dollar rate of Egypt and Iraq is more than 14 days old/)).querySelector("a")!.getAttribute("href")).toBe("/admin/settings#rates");cleanup();
  const p=pages([]),r=render(<OwnerOldRate pages={p}/>);await waitFor(()=>expect(p.rates).toHaveBeenCalled());expect(r.container.innerHTML).toBe("");
 });
});
