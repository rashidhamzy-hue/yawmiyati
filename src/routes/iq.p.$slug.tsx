import {createFileRoute} from "@tanstack/react-router";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/iq/p/$slug")({
 loader:({params})=>loadProductSeo("iq",params.slug),
 head:({loaderData})=>productHead("iq",loaderData),
 notFoundComponent:({data})=><StoreNotFound market="iq" kind="product" data={data}/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <StoreProductPage market="iq" slug={slug} initial={initial??null}/>;}
});
