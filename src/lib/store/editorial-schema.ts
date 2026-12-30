import {marketExperience} from "./market-experience";
import {saudiHomeQuestions} from "./saudi-commerce-content";
import {shopCopy} from "./shop-copy";
import {planCategorySeo} from "./seo-planning";
import {markets,type MarketCode} from "./markets";
import {breadcrumbNode,organizationNode,serializeJsonLd,websiteNode} from "@/lib/seo/structured-data";
/** Truthful editorial markup only: store identity, site search, visible FAQ and breadcrumbs. No offers or stock. */
/** The three questions the home page shows (how to pay, delivery, returns); the rest are in the help centre. The page and its structured data read this one list: a search engine is told only what a visitor sees. */
export const homeQuestions=(market:MarketCode)=>(market==="sa"?saudiHomeQuestions:marketExperience[market].questions).filter((_,i)=>i===1||i===3||i===4);
export function editorialSchema(market:MarketCode,category?:string){
 const language=markets[market].locale;
 if(category!==undefined){
  const page=planCategorySeo(market,category);
  if(!page)return null;
  return {"@context":"https://schema.org",...breadcrumbNode(market,[{name:shopCopy(market).sectionNames[category as string]??page.title,suffix:"/c/"+category}])};
 }
 const questions=homeQuestions(market);
 return {"@context":"https://schema.org","@graph":[
  organizationNode(),
  websiteNode(market),
  {"@type":"FAQPage",inLanguage:language,mainEntity:questions.map(q=>({"@type":"Question",name:q.question,acceptedAnswer:{"@type":"Answer",text:q.answer}}))}
 ]};
}
export function serializeEditorialSchema(value:NonNullable<ReturnType<typeof editorialSchema>>){
 return serializeJsonLd(value);
}
