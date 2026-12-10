import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/iq/offers")({
 loader:()=>loadPageSeed("iq",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("iq","/offers"),meta:shareMeta("iq",{title:metaCopy("iq").offersTitle,description:metaCopy("iq").offersDescription,robots:"noindex,nofollow"},"/offers")}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="iq"/></PageSeedProvider>;}
});
