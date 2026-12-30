import {readFileSync} from "node:fs";
import {act,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {handleOldPhone,oldPhoneScript,oldStylesheet} from "@/lib/old-phones";
import {endOrderAttempt} from "@/lib/store/order-attempt";
import {CodCheckoutForm} from "@/components/store/CodCheckoutForm";
import {useOrderSend} from "@/lib/store/use-order-send";
import {shopCopy} from "@/lib/store/shop-copy";
/** @vitest-environment jsdom */

// Old phones (30 Dec 2026): docs/handoff/OLD-PHONES.md. With whole pages and real old browsers: scripts/in-app-walk.cjs.
const line={kind:"item" as const,listing_id:"id-lamp",slug:"lamp",title:"مصباح",image:null,quantity:1};
const typed={"cod-name":"سارة أحمد","cod-phone":"0501234567","cod-city":"دبي","cod-address":"شارع الشيخ زايد، مبنى 12"};
afterEach(()=>{endOrderAttempt("ae");vi.restoreAllMocks();vi.useRealTimers();vi.unstubAllGlobals();});

describe("an old phone",()=>{
 const run=(w:Record<string,unknown>)=>{const doc={createElement:()=>({} as Record<string,string>),head:{appendChild:vi.fn()}};const loc={pathname:"/om/cart",replace:vi.fn()};new Function("window","document","location","CSS","AbortController",oldPhoneScript("x1"))(w,doc,loc,w["CSS"],AbortController);return {doc,loc};};
 const able={WeakRef:class{},CSS:{supports:()=>true},CSSLayerBlockRule:class{}};
 it("below the line goes to the page that says so, with its own store",()=>{
  expect(run({...able,WeakRef:undefined}).loc.replace).toHaveBeenCalledWith("/old-phone?s=om");
  expect(run({...able,CSS:{supports:(q:string)=>q!=="selector(:is(a))"}}).loc.replace).toHaveBeenCalled();
  expect(run(able).loc.replace).not.toHaveBeenCalled();
 });
 it("above the line gets the functions it lacks and the older stylesheet; a new phone gets neither",()=>{
  const crypto={getRandomValues:(b:Uint8Array)=>globalThis.crypto.getRandomValues(b)} as unknown as Crypto,Signal={} as {timeout?:(ms:number)=>AbortSignal};
  const old=run({...able,CSSLayerBlockRule:undefined,crypto,AbortSignal:Signal});
  expect(crypto.randomUUID()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  vi.useFakeTimers();const s=Signal.timeout!(50);expect(s.aborted).toBe(false);vi.advanceTimersByTime(60);expect(s.aborted).toBe(true);
  expect(old.doc.head.appendChild).toHaveBeenCalledTimes(1);
  const own=()=>"own";const now=run({...able,crypto:{randomUUID:own}});expect(now.doc.head.appendChild).not.toHaveBeenCalled();
 });
 it("is written in the language every browser reads",()=>{expect(oldPhoneScript("x")).not.toMatch(/=>|\b(let|const|class|async)\b|`|\?\.|\?\?/);});
 it("gets the same rules without layers, with plain colours and older words",()=>{
  const css=oldStylesheet(`@layer properties{@supports (((-webkit-hyphens:none)) and (not (margin-trim:inline))){*{--tw-x:0}}}@layer theme{:root{--p:oklch(50% .15 5);--q:var(--p)}}@layer base,components;@layer utilities{.a{color:var(--p)}.b{background:var(--q)}@supports (color:color-mix(in lab, red, red)){.b{background:color-mix(in oklab, var(--q) 40%, transparent)}}@media (width>=40rem){.c{content:"}"}}}`);
  expect(css).not.toMatch(/@layer|oklch|color-mix|width>=/);
  expect(css).toMatch(/--p:rgb\(16\d,\d+,\d+\)/);expect(css).toMatch(/\.b\{background:rgba\(16\d,\d+,\d+,0\.4\)\}/);
  expect(css).toContain('@media (min-width:40rem){.c{content:"}"}}');expect(css.split("{").length).toBe(css.split("}").length-1);
 });
 it("both addresses answer, and nothing else does",async()=>{
  const at=(p:string)=>handleOldPhone(new Request("https://x.test"+p),"a{}");
  const page=await at("/old-phone?s=eg")!.text();expect(page).not.toMatch(/<script|<button/);expect(page).toContain("أقدم من أن يعرض المتجر");
  expect(at("/old-phone.css")!.headers.get("content-type")).toContain("text/css");expect(at("/sa")).toBeNull();
 });
});

describe("the send button",()=>{
 function Sender(){const o=useOrderSend("ae",{active:false,onPlaced:()=>{},onClosed:()=>{},unavailable:"x"});
  return <><CodCheckoutForm market="ae" onValidityChange={o.setFormValid} onChange={o.setForm}/><button data-submit-order="" onClick={()=>{o.chooseDestination(o.regions[0]!.value);void o.send({lines:[line],total:12900n,can:true,ownerTest:false,quantity_offer:false,set:false});}}>{o.sending?"sending":"send"}</button><p>{o.notice}</p></>;}
 it("comes back with a message when anything on the way fails",async()=>{
  render(<Sender/>);for(const [id,value] of Object.entries(typed))fireEvent.change(document.getElementById(id)!,{target:{value}});
  const b=screen.getByText("send");
  await act(async()=>{fireEvent.click(b);});// the first press chooses the region
  vi.spyOn(globalThis.crypto,"getRandomValues").mockImplementation(()=>{throw Error("not on this phone");});vi.stubGlobal("TextEncoder",class{constructor(){throw Error("nor this");}});
  await act(async()=>{fireEvent.click(b);});
  await waitFor(()=>expect(b.textContent).toBe("send"));expect(screen.getByText(shopCopy("ae").orderTryAgain)).toBeTruthy();
 });
});
describe("the store's own code",()=>{
 it("never looks back in a pattern where a page reads it",()=>{for(const f of ["components/store/PageParts.tsx","lib/store/say-once.ts","lib/store/opened-categories.ts"])expect(readFileSync("src/"+f,"utf8")).not.toMatch(/\(\?<[=!]/);});
});
