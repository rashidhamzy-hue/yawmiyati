import {createFileRoute} from "@tanstack/react-router";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/ae/p/$slug")({
 loader:({params})=>loadProductSeo("ae",params.slug),
 head:({loaderData})=>productHead("ae",loaderData),
 notFoundComponent:()=><StoreNotFound market="ae" kind="product"/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <StoreProductPage market="ae" slug={slug} initial={initial??null}/>;}
});
