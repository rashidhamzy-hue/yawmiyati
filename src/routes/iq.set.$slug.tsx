import {setHead} from "@/lib/seo/route-head";
import {createFileRoute} from "@tanstack/react-router";
import {StoreSetPage} from "@/components/store/StoreOffersPage";
import {loadPageSeed,setSeedOr404} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/iq/set/$slug")({
 head:({params,loaderData})=>setHead("iq",params.slug,loaderData),
 // The set arrives with its pieces (read by the server), not as a loading skeleton.
 loader:async({params})=>setSeedOr404(params.slug,await loadPageSeed("iq",{rows:true,offers:true,set:params.slug})),
 component:()=>{const {slug}=Route.useParams();const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreSetPage market="iq" slug={slug}/></PageSeedProvider>;}
});
