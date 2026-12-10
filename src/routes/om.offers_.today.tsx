import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/om/offers_/today")({
 head:()=>({links:canonicalLink("om","/offers/today"),meta:shareMeta("om",{title:metaCopy("om").todayOffersTitle,description:metaCopy("om").todayOffersDescription,robots:"noindex,nofollow"},"/offers/today")}),
 loader:()=>loadPageSeed("om",{daily:true}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="om"/></PageSeedProvider>;}
});
