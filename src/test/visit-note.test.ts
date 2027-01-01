import {beforeEach,describe,expect,it,vi} from "vitest";
import {VISIT_SAMPLE,arrival,noteVisit,resetVisits} from "@/lib/store/visit-note.server";
const PHONE="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const ask=(path:string,h:Record<string,string>={},method="GET")=>new Request("https://shop.test"+path,{method,headers:{accept:"text/html,*/*","user-agent":PHONE,...h}});
const db={origin:"https://db.test",key:"k"};
beforeEach(resetVisits);
describe("who counts as arriving",()=>{
 it("a person from outside, and whether a search engine, a site or an ad sent them",()=>{
  expect(arrival(ask("/sa/"))).toEqual({store:"sa",slug:null,outside:false});
  expect(arrival(ask("/sa/p/kettle-1",{referer:"https://www.google.com/"}))).toEqual({store:"sa",slug:"kettle-1",outside:true});
  expect(arrival(ask("/eg/p/kettle-1?ttclid=x"))).toMatchObject({store:"eg",outside:true});
  expect(arrival(ask("/ae/c/home"))).toMatchObject({store:"ae",slug:null});
 });
 it("not a step inside the store, a robot, a prefetch, a file or another address",()=>{
  for(const r of [ask("/sa/p/a-1",{referer:"https://shop.test/sa/"}),ask("/sa/p/a-1",{"user-agent":"Googlebot/2.1"}),ask("/sa/p/a-1",{"user-agent":"HeadlessChrome"}),ask("/sa/",{"sec-purpose":"prefetch"}),ask("/sa/",{accept:"application/json"}),ask("/admin"),ask("/sab"),ask("/sa/",{},"POST")])expect(arrival(r)).toBeNull();
 });
});
describe("what the database is told",()=>{
 const told=(f:ReturnType<typeof vi.fn>)=>f.mock.calls.map(c=>JSON.parse((c[1] as RequestInit).body as string));
 it("one arrival in ten, for ten; a found page once; nothing of the person",()=>{
  const send=vi.fn(async()=>new Response("")),found=ask("/sa/p/kettle-1",{referer:"https://www.google.com/search?q=secret"});
  for(let i=0;i<10;i++)noteVisit(ask("/sa/"),200,db,undefined,send as never,()=>i/10);
  expect(told(send)).toEqual([{p_store:"sa",p_visits:VISIT_SAMPLE,p_slug:null}]);
  for(let i=0;i<3;i++)noteVisit(found,200,db,undefined,send as never,()=>0.9);
  expect(told(send)[1]).toEqual({p_store:"sa",p_visits:0,p_slug:"kettle-1"});expect(send).toHaveBeenCalledTimes(2);expect(JSON.stringify(send.mock.calls)).not.toMatch(/secret|google|iPhone/);
 });
 it("only a page that was really shown, and a database that does not answer harms nobody",async()=>{
  const send=vi.fn(async()=>{throw Error("down");}),wait:Promise<unknown>[]=[];
  noteVisit(ask("/sa/p/a-1"),404,db,undefined,send as never,()=>0);expect(send).not.toHaveBeenCalled();
  noteVisit(ask("/sa/"),200,db,{waitUntil:p=>{wait.push(p);}},send as never,()=>0);await expect(Promise.all(wait)).resolves.toEqual([undefined]);
 });
});
