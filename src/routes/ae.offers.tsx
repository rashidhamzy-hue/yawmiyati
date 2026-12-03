import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/ae/offers")({
 loader:()=>loadPageSeed("ae",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("ae","/offers"),meta:[{title:metaCopy("ae").offersTitle},{name:"description",content:metaCopy("ae").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="ae"/></PageSeedProvider>;}
});
