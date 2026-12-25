import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreSetPage} from "@/components/store/StoreOffersPage";
import {setTitleFor} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
import {loadPageSeed,setSeedOr404} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
export const Route=createFileRoute("/om/set/$slug")({
 head:({params,loaderData})=>({links:/^[a-z0-9][a-z0-9_-]{0,139}$/.test(params.slug)?canonicalLink("om","/set/"+params.slug):[],meta:[{title:setTitleFor("om",params.slug,loaderData)},{name:"robots",content:pageRobots("/om/set/"+params.slug)}]}),
 // The set arrives with its pieces (read by the server), not as a loading skeleton.
 loader:async({params})=>setSeedOr404(params.slug,await loadPageSeed("om",{rows:true,offers:true,set:params.slug})),
 component:()=>{const {slug}=Route.useParams();const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreSetPage market="om" slug={slug}/></PageSeedProvider>;}
});
