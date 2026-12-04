import {createFileRoute} from "@tanstack/react-router";
import {DailyOffersPage} from "@/components/store/DailyOffers";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/sa/offers_/today")({
 head:()=>({links:canonicalLink("sa","/offers/today"),meta:[{title:metaCopy("sa").todayOffersTitle},{name:"description",content:metaCopy("sa").todayOffersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 loader:()=>loadPageSeed("sa",{daily:true}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><DailyOffersPage market="sa"/></PageSeedProvider>;}
});
