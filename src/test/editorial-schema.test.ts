import {describe,it,expect} from "vitest";
import {editorialSchema,serializeEditorialSchema} from "../lib/store/editorial-schema";
import {marketExperience} from "../lib/store/market-experience";
import {saudiHomeQuestions} from "../lib/store/saudi-commerce-content";
import {SEO_EDITORIAL_SLUGS} from "../lib/store/seo-planning";
describe("editorial schema rendered on prelaunch pages",()=>{
 it.each(["sa","ae","om","eg","iq"] as const)("uses visible FAQ copy and excludes offers in %s",market=>{
  const schema=editorialSchema(market)!;
  const graph=(schema as {"@graph"?:Array<Record<string,unknown>>})["@graph"]!;
  expect(graph.map(x=>x["@type"])).toEqual(["Organization","WebSite","FAQPage"]);
  // 30 Dec 2026: the home page shows three of the questions, and its structured data lists exactly those.
  const expected=(market==="sa"?saudiHomeQuestions:marketExperience[market].questions).filter((_,i)=>i===1||i===3||i===4);
  expect(graph[2].mainEntity).toEqual(expected.map(q=>({"@type":"Question",name:q.question,acceptedAnswer:{"@type":"Answer",text:q.answer}})));
  expect(JSON.parse(serializeEditorialSchema(schema))).toEqual(schema);
  for(const slug of SEO_EDITORIAL_SLUGS){
   const c=editorialSchema(market,slug)!;
   expect(c["@type"]).toBe("BreadcrumbList");
   expect(JSON.stringify(c)).toContain("/"+market+"/c/"+slug);
  }
  expect(editorialSchema(market,"preview-product")).toBeNull();
 });
});
