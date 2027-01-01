import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/iq/offers_/today")({
 head:()=>({links:canonicalLink("iq","/offers/today"),scripts:crumbScript("iq",[{name:shopCopy("iq").offersNav,suffix:"/offers"},{name:shopCopy("iq").dailyNav,suffix:"/offers/today"}]),meta:shareMeta("iq",{title:metaCopy("iq").todayOffersTitle,description:metaCopy("iq").todayOffersDescription},"/offers/today")}),
 loader:async()=>todaySeedOrRedirect("iq",await loadPageSeed("iq",{daily:true,pairsWhenEmpty:true})),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="iq"/></PageSeedProvider>;}
});
