import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/ae/offers_/today")({
 head:()=>({links:canonicalLink("ae","/offers/today"),meta:[{title:metaCopy("ae").todayOffersTitle},{name:"description",content:metaCopy("ae").todayOffersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <DailyOffersPage market="ae"/>
});
