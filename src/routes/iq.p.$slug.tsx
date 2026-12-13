import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/iq/p/$slug")({
 loader:({params})=>loadProductSeo("iq",params.slug),
 head:({loaderData})=>productHead("iq",loaderData),
 notFoundComponent:()=><StoreNotFound market="iq" kind="product"/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <MarketPreview market="iq" slug={slug} initial={initial}/>;}
});
