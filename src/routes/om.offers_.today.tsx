import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/om/offers_/today")({
 head:()=>({links:canonicalLink("om","/offers/today"),scripts:crumbScript("om",[{name:shopCopy("om").offersNav,suffix:"/offers"},{name:shopCopy("om").dailyNav,suffix:"/offers/today"}]),meta:shareMeta("om",{title:metaCopy("om").todayOffersTitle,description:metaCopy("om").todayOffersDescription},"/offers/today")}),
 loader:async()=>todaySeedOrRedirect("om",await loadPageSeed("om",{daily:true,pairsWhenEmpty:true})),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="om"/></PageSeedProvider>;}
});
