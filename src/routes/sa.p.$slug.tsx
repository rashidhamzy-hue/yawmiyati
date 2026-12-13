import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/sa/p/$slug")({
 loader:({params})=>loadProductSeo("sa",params.slug),
 head:({loaderData})=>productHead("sa",loaderData),
 notFoundComponent:()=><StoreNotFound market="sa" kind="product"/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <MarketPreview market="sa" slug={slug} initial={initial}/>;}
});
