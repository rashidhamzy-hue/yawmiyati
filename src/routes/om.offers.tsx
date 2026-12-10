import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/om/offers")({
 loader:()=>loadPageSeed("om",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("om","/offers"),meta:shareMeta("om",{title:metaCopy("om").offersTitle,description:metaCopy("om").offersDescription,robots:"noindex,nofollow"},"/offers")}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="om"/></PageSeedProvider>;}
});
