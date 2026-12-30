import {infoPage,type InfoTopic} from "@/lib/store/info-page";
import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {SHARED_INFO_TOPICS,marketUrl} from "./site";
import {breadcrumbNode,faqNode,graph,organizationNode,serializeJsonLd} from "./structured-data";
/** The structured data of an information page: where it stands, the help page's own questions, and who the About page is about. */
export function infoScripts(market:MarketCode,topic:string){
 if(!(SHARED_INFO_TOPICS as readonly string[]).includes(topic))return [];
 const page=infoPage(market,topic as InfoTopic),suffix="/info/"+topic,url=marketUrl(market,suffix);
 const faq=topic==="help"?faqNode(url,pageCopy(market).helpSections.flatMap(s=>s.items.map(([q,a])=>({q,a}))),20):null;
 const about=topic==="about"?{"@type":"AboutPage","@id":url+"#page",url,name:page.title,description:page.intro,about:{"@id":organizationNode()["@id"]}}:null;
 return [{type:"application/ld+json",children:serializeJsonLd(graph(breadcrumbNode(market,[{name:page.title,suffix}]),faq,about,about?organizationNode():null))}];
}
