import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/iq/offers_/today")({
 head:()=>({links:canonicalLink("iq","/offers/today"),meta:[{title:metaCopy("iq").todayOffersTitle},{name:"description",content:metaCopy("iq").todayOffersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <DailyOffersPage market="iq"/>
});
