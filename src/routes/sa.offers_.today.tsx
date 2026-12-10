import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/sa/offers_/today")({
 head:()=>({links:canonicalLink("sa","/offers/today"),meta:shareMeta("sa",{title:metaCopy("sa").todayOffersTitle,description:metaCopy("sa").todayOffersDescription,robots:"noindex,nofollow"},"/offers/today")}),
 loader:()=>loadPageSeed("sa",{daily:true}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="sa"/></PageSeedProvider>;}
});
