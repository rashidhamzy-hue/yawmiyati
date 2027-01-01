import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/ae/offers_/today")({
 head:()=>({links:canonicalLink("ae","/offers/today"),scripts:crumbScript("ae",[{name:shopCopy("ae").offersNav,suffix:"/offers"},{name:shopCopy("ae").dailyNav,suffix:"/offers/today"}]),meta:shareMeta("ae",{title:metaCopy("ae").todayOffersTitle,description:metaCopy("ae").todayOffersDescription},"/offers/today")}),
 loader:async()=>todaySeedOrRedirect("ae",await loadPageSeed("ae",{daily:true,pairsWhenEmpty:true})),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="ae"/></PageSeedProvider>;}
});
