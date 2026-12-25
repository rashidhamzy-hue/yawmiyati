import {createFileRoute} from "@tanstack/react-router";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/om/p/$slug")({
 loader:({params})=>loadProductSeo("om",params.slug),
 head:({loaderData})=>productHead("om",loaderData),
 notFoundComponent:()=><StoreNotFound market="om" kind="product"/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <StoreProductPage market="om" slug={slug} initial={initial??null}/>;}
});
