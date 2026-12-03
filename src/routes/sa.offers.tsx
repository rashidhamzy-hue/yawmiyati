import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/sa/offers")({
 loader:()=>loadPageSeed("sa",{rows:true,offers:true,daily:true}),
 head:()=>({links:canonicalLink("sa","/offers"),meta:[{title:metaCopy("sa").offersTitle},{name:"description",content:metaCopy("sa").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="sa"/></PageSeedProvider>;}
});
