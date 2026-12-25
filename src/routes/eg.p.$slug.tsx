import {createFileRoute} from "@tanstack/react-router";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/eg/p/$slug")({
 loader:({params})=>loadProductSeo("eg",params.slug),
 head:({loaderData})=>productHead("eg",loaderData),
 notFoundComponent:()=><StoreNotFound market="eg" kind="product"/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <StoreProductPage market="eg" slug={slug} initial={initial??null}/>;}
});
