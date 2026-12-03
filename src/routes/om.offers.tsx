import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/om/offers")({
 loader:()=>loadPageSeed("om",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("om","/offers"),meta:[{title:metaCopy("om").offersTitle},{name:"description",content:metaCopy("om").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="om"/></PageSeedProvider>;}
});
