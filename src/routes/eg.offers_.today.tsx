import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/eg/offers_/today")({
 head:()=>({links:canonicalLink("eg","/offers/today"),meta:shareMeta("eg",{title:metaCopy("eg").todayOffersTitle,description:metaCopy("eg").todayOffersDescription,robots:"noindex,nofollow"},"/offers/today")}),
 loader:()=>loadPageSeed("eg",{daily:true}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="eg"/></PageSeedProvider>;}
});
