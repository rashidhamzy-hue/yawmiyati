import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/eg/offers_/today")({
 head:()=>({links:canonicalLink("eg","/offers/today"),scripts:crumbScript("eg",[{name:shopCopy("eg").offersNav,suffix:"/offers"},{name:shopCopy("eg").dailyNav,suffix:"/offers/today"}]),meta:shareMeta("eg",{title:metaCopy("eg").todayOffersTitle,description:metaCopy("eg").todayOffersDescription},"/offers/today")}),
 loader:async()=>todaySeedOrRedirect("eg",await loadPageSeed("eg",{daily:true,pairsWhenEmpty:true})),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="eg"/></PageSeedProvider>;}
});
