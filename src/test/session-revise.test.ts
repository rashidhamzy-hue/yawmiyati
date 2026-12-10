import {describe,expect,it} from "vitest";
// @ts-expect-error plain .mjs helper
import {reviseBatches,reviseSql} from "../../scripts/session-answers.mjs";
import {pageFindings} from "../../scripts/session-voice-check";

describe("session mode: rewriting live pages",()=>{
 const page=(n:number)=>({store:"sa",listing_id:"2509a2a0-61aa-4a1a-8489-a2b24695"+String(1000+n),content:{title:"مظلة "+n,description:"يمكنك وضعها في الحقيبة."},reviewed:true});
 it("sends pages 15 at a time, each as its own dollar-quoted JSON",()=>{
  const batches=reviseBatches(JSON.stringify(Array.from({length:32},(_,i)=>page(i))));
  expect(batches.map((b:unknown[])=>b.length)).toEqual([15,15,2]);
  const sql=reviseSql(batches[2]);
  expect(sql.match(/public\.brain_session_revise\(/g)).toHaveLength(2);expect(sql).toContain('"reviewed":true');
  // A page whose text contains the quoting tag gets another tag.
  expect(reviseSql([{...page(1),content:{title:"a $v$ b"}}])).toContain("$vv$");
 });
 it("refuses a file with a bad store, id or content",()=>{
  for(const bad of [{...page(1),store:"us"},{...page(1),listing_id:"x"},{...page(1),content:"text"},{...page(1),content:[1]}])
   expect(()=>reviseBatches(JSON.stringify([bad]))).toThrow(/bad page/);
 });
 it("a page is clean only in the general address; search keywords are not read",()=>{
  expect(pageFindings({title:"مظلة قابلة للطي",description:"يمكنك وضعها في الحقيبة. اضغط الزر لفتحها.",seo:{keywords:["شنطة","مظله"],slug:"x"}})).toEqual([]);
  const found=pageFindings({title:"مظلة",how_to_use:["اضغطي الزر","لا تتركيها مبللة"],description:"في حقيبتكِ"}).join(" ");
  for(const w of ["«اضغطي»","«تتركيها»","«حقيبتكِ»"])expect(found).toContain("feminine address: "+w);
 });
});
