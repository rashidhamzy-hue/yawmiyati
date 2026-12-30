import {setHead} from "@/lib/seo/route-head";
import {createFileRoute} from "@tanstack/react-router";
import {StoreSetPage} from "@/components/store/StoreOffersPage";
import {loadPageSeed,setSeedOr404} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/ae/set/$slug")({
 head:({params,loaderData})=>setHead("ae",params.slug,loaderData),
 // The set arrives with its pieces (read by the server), not as a loading skeleton.
 loader:async({params})=>setSeedOr404(params.slug,await loadPageSeed("ae",{rows:true,offers:true,set:params.slug})),
 component:()=>{const {slug}=Route.useParams();const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreSetPage market="ae" slug={slug}/></PageSeedProvider>;}
});
