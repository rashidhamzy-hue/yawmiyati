import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/sa/offers_/today")({
 head:()=>({links:canonicalLink("sa","/offers/today"),meta:[{title:metaCopy("sa").todayOffersTitle},{name:"description",content:metaCopy("sa").todayOffersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <DailyOffersPage market="sa"/>
});
