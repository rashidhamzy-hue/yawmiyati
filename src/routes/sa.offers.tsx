import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/sa/offers")({
 loader:()=>loadPageSeed("sa",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("sa","/offers"),meta:shareMeta("sa",{title:metaCopy("sa").offersTitle,description:metaCopy("sa").offersDescription,robots:"noindex,nofollow"},"/offers")}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="sa"/></PageSeedProvider>;}
});
