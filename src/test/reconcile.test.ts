import {describe,expect,it} from "vitest";
import {metaReceived,reconcile,WHY,type ReconcileDeps} from "../../supabase/functions/_shared/ads/reconcile";

// Made-up answers in the shape of each platform's public documentation; no real account has answered this code yet (TRACKING.md).
const NOW=Date.parse("2027-01-20T06:38:00Z"),FROM="2027-01-18T21:00:00Z",TO="2027-01-19T21:00:00Z";
const day=(platform:string,numbers:string[])=>({platform,day:"2027-01-19",from:FROM,to:TO,orders:numbers.length+1,expected:numbers.length,numbers});
const hour=(iso:string,count:number,value="Purchase")=>({start_time:iso,data:[{value,count},{value:"PageView",count:900}]});
const web=(x:{meta?:unknown;status?:number})=>{const calls:{url:string;init:RequestInit}[]=[];const f=(async(u:unknown,init:RequestInit)=>{const url=String(u);calls.push({url,init});return Response.json(x.meta,{status:x.status??200});}) as unknown as typeof fetch;return {f,calls};};
const run=async(days:unknown[],x:Parameters<typeof web>[0],d:Partial<ReconcileDeps>={})=>{const w=web(x),saved:Record<string,unknown>[]=[];
 const out=await reconcile({rpc:(async(fn:string,a:Record<string,unknown>)=>{if(fn==="tracking_reconcile_days")return days;saved.push(...(a["p_rows"] as Record<string,unknown>[]));return 1;}) as ReconcileDeps["rpc"],now:()=>NOW,meta:{token:"fake-token",pixel:"1234567890123456"},fetchImpl:w.f,...d});return {out,saved,calls:w.calls};};

describe("the daily comparison",()=>{
 it("switched off: no day is asked for and no platform is called",async()=>{const r=await run([],{});expect(r.out).toEqual({days:0,told:0});expect(r.calls).toEqual([]);expect(r.saved).toEqual([]);});
 it("Meta: the Pixel's purchases from our server inside the day, nothing outside it",async()=>{
  const {f,calls}=web({meta:{data:[hour("2027-01-18T20:00:00+0000",7),hour("2027-01-18T21:00:00+0000",2),hour("2027-01-19T20:00:00+0000",3),hour("2027-01-19T21:00:00+0000",9)]}});
  expect(await metaReceived({token:"fake-token",pixel:"1234567890123456"},FROM,TO,f)).toBe(5);
  const u=new URL(calls[0]!.url);expect(u.pathname).toMatch(/\/1234567890123456\/stats$/);expect(Object.fromEntries(u.searchParams)).toEqual({aggregation:"event",event_source:"SERVER_ONLY",start_time:String(Date.parse(FROM)/1000),end_time:String(Date.parse(TO)/1000)});
  expect(u.href).not.toContain("fake-token");
 });
 it("a platform that gives no count, is not connected or does not answer: no figure, but a reason, and the others go on",async()=>{
  const r=await run([day("snapchat",["a"]),day("tiktok",["a"]),day("meta",["a"])],{meta:{error:{code:190,message:"secret detail"}},status:400});
  expect(r.saved.map(x=>x["received"])).toEqual([null,null,null]);expect(r.saved[0]!["why"]).toBe(WHY.snapchat);expect(r.saved[1]!["why"]).toBe(WHY.tiktok);
  for(const x of r.saved.slice(2)){expect(x["why"]).toMatch(/^It did not answer/);expect(x["why"]).not.toMatch(/fake|BEGIN/);}
  const n=await run([day("meta",["a"])],{},{meta:null});expect(n.saved.map(x=>x["why"])).toEqual([WHY.not_connected]);expect(n.calls).toEqual([]);
 });
});
