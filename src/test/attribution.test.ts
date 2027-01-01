import {beforeEach,describe,expect,it,vi} from "vitest";
import {attributionProps,captureAttribution,clickId,consentAnswer,fbcFrom,getAttribution,keptClickIds,parseTouch,persistAttributionAfterConsent} from "@/lib/analytics/attribution";

beforeEach(()=>{localStorage.clear();sessionStorage.clear();});
describe("ad attribution",()=>{
 it("reads UTM tags and ad click ids",()=>{
  const t=parseTouch("https://yawmiyati.shop/sa/p/x?utm_source=meta&utm_medium=paid_social&utm_campaign=frother_nov&utm_content=video_a&fbclid=AbC123","",new Date("2026-11-26T10:00:00Z"))!;
  expect(t).toMatchObject({source:"meta",medium:"paid_social",campaign:"frother_nov",content:"video_a",landing_path:"/sa/p/x"});
  expect(t.click_ids.fbclid).toBe("AbC123");
  expect(fbcFrom(t)).toBe("fb.1."+Date.parse("2026-11-26T10:00:00Z")+".AbC123");
 });
 it("infers sources from click ids, search engines and AI assistants; ignores internal navigation",()=>{
  expect(parseTouch("https://yawmiyati.shop/sa?gclid=g1","")).toMatchObject({source:"google",medium:"paid"});
  expect(parseTouch("https://yawmiyati.shop/sa","https://www.google.com/")).toMatchObject({source:"google.com",medium:"organic"});
  expect(parseTouch("https://yawmiyati.shop/sa","https://chatgpt.com/")).toMatchObject({medium:"ai_assistant"});
  expect(parseTouch("https://yawmiyati.shop/sa","https://www.instagram.com/")).toMatchObject({source:"instagram.com",medium:"referral"});
  expect(parseTouch("https://yawmiyati.shop/sa/c/kitchen","https://yawmiyati.shop/sa")).toBeNull();
 });
 it("keeps first touch, updates last touch, session-only until consent",()=>{
  captureAttribution("https://yawmiyati.shop/sa?utm_source=tiktok&utm_campaign=a","");
  captureAttribution("https://yawmiyati.shop/sa?utm_source=meta&utm_campaign=b","");
  captureAttribution("https://yawmiyati.shop/sa/c/home","https://yawmiyati.shop/sa");
  const a=getAttribution();
  expect(a.first?.source).toBe("tiktok");expect(a.last?.source).toBe("meta");
  expect(localStorage.getItem("ym.attr.first.v1")).toBeNull();
  expect(attributionProps(a)).toMatchObject({ym_first_source:"tiktok",ym_last_campaign:"b"});
  localStorage.setItem("yawmiyati.consent.v1","granted");persistAttributionAfterConsent();
  expect(JSON.parse(localStorage.getItem("ym.attr.first.v1")!).source).toBe("tiktok");
 });
 it("every platform's click id is kept for 30 days on its own, also when a later visit came from somewhere else",()=>{
  const day=86_400_000,now=Date.now();localStorage.setItem("yawmiyati.consent.v1","granted");
  captureAttribution("https://yawmiyati.shop/sa?utm_source=snapchat&utm_medium=paid&ScCid=fake-snap-0001","");captureAttribution("https://yawmiyati.shop/sa?gclid=fake-google-01","");captureAttribution("https://yawmiyati.shop/sa?wbraid=fake-wbraid-01","");captureAttribution("https://yawmiyati.shop/sa?ttclid=short","");
  captureAttribution("https://yawmiyati.shop/sa","https://www.instagram.com/");
  expect(keptClickIds()).toEqual({sccid:"fake-snap-0001",gclid:"fake-google-01",wbraid:"fake-wbraid-01"});expect(clickId("sccid")).toBe("fake-snap-0001");expect(clickId("ttclid")).toBeUndefined();
  expect(keptClickIds(now+29*day)).toHaveProperty("sccid");expect(keptClickIds(now+31*day)).toEqual({});
  localStorage.setItem("yawmiyati.consent.v1","denied");expect(keptClickIds()).toEqual({});expect(consentAnswer()).toBe("denied");
 });
 it("strips unsafe characters from tags",()=>{
  expect(parseTouch("https://yawmiyati.shop/sa?utm_source=%3Cscript%3Ex","")!.source).toBe("scriptx");
 });
 it("a reload at the order form does not put the app's referrer in the place of the ad",()=>{
  const ad="https://souqhana.com/sa/p/x?utm_source=tiktok&utm_medium=paid&utm_campaign=mops&utm_content=v2&ttclid=fake-click-0001";
  captureAttribution(ad,"https://www.tiktok.com/",false);const at=getAttribution().last!.at;
  captureAttribution("https://souqhana.com/sa/checkout","https://www.tiktok.com/",true);expect(getAttribution().last).toMatchObject({source:"tiktok",medium:"paid",campaign:"mops",content:"v2"});
  captureAttribution(ad,"https://www.tiktok.com/",true);expect(getAttribution().last!.at).toBe(at);
  // A real new arrival still counts.
  captureAttribution("https://souqhana.com/sa","https://www.google.com/",false);expect(getAttribution().last).toMatchObject({source:"google.com",medium:"organic"});
 });
 it("where storage is refused the ad's name and campaign go with the tab, the click id never",async()=>{
  const refuse=[vi.spyOn(Storage.prototype,"getItem"),vi.spyOn(Storage.prototype,"setItem")].map(s=>s.mockImplementation(()=>{throw new DOMException("blocked");}));
  try{
   captureAttribution("https://souqhana.com/sa/p/x?utm_source=snapchat&utm_medium=paid&utm_campaign=lamps&ScCid=fake-snap-0001","",false);
   expect(keptClickIds()).toEqual({sccid:"fake-snap-0001"});expect(window.name).not.toContain("fake-snap");
   vi.resetModules();const fresh=await import("@/lib/analytics/attribution"); // the next loaded page
   expect(fresh.getAttribution().last).toMatchObject({source:"snapchat",campaign:"lamps",click_ids:{sccid:"-"}});expect(fresh.keptClickIds()).toEqual({});
  }finally{refuse.forEach(s=>s.mockRestore());window.name="";}
 });
 it("a visit inside an app that says nothing else is named by the app, and never replaces an ad",()=>{
  const ua=vi.spyOn(window.navigator,"userAgent","get").mockReturnValue("Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 340.0.0.18.111");
  try{
   captureAttribution("https://souqhana.com/sa","",false);expect(getAttribution().last).toMatchObject({source:"instagram",medium:"referral",click_ids:{}});
   captureAttribution("https://souqhana.com/sa?utm_source=instagram&utm_medium=paid&utm_campaign=a","",false);captureAttribution("https://souqhana.com/sa","",false);expect(getAttribution().last).toMatchObject({campaign:"a"});
  }finally{ua.mockRestore();}
 });
});
