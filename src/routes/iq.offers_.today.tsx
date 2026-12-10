import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/iq/offers_/today")({
 head:()=>({links:canonicalLink("iq","/offers/today"),meta:shareMeta("iq",{title:metaCopy("iq").todayOffersTitle,description:metaCopy("iq").todayOffersDescription,robots:"noindex,nofollow"},"/offers/today")}),
 loader:()=>loadPageSeed("iq",{daily:true}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="iq"/></PageSeedProvider>;}
});
