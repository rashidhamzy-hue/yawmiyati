import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/sa/offers_/today")({
 head:()=>({links:canonicalLink("sa","/offers/today"),scripts:crumbScript("sa",[{name:shopCopy("sa").offersNav,suffix:"/offers"},{name:shopCopy("sa").dailyNav,suffix:"/offers/today"}]),meta:shareMeta("sa",{title:metaCopy("sa").todayOffersTitle,description:metaCopy("sa").todayOffersDescription},"/offers/today")}),
 loader:async()=>todaySeedOrRedirect("sa",await loadPageSeed("sa",{daily:true,pairsWhenEmpty:true})),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="sa"/></PageSeedProvider>;}
});
