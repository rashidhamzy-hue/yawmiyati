import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {crumbScript} from "@/lib/seo/structured-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {sharedPageLinks} from "@/lib/seo/site";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/eg/offers")({
 loader:()=>loadPageSeed("eg",{rows:true,offers:true,daily:true}),
 head:()=>({links:sharedPageLinks("eg","/offers"),scripts:crumbScript("eg",[{name:shopCopy("eg").offersNav,suffix:"/offers"}]),meta:shareMeta("eg",{title:metaCopy("eg").offersTitle,description:metaCopy("eg").offersDescription},"/offers")}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreOffersPage market="eg"/></PageSeedProvider>;}
});
