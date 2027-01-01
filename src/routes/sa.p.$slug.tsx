import {createFileRoute} from "@tanstack/react-router";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/sa/p/$slug")({
 loader:({params})=>loadProductSeo("sa",params.slug),
 head:({loaderData})=>productHead("sa",loaderData),
 notFoundComponent:({data})=><StoreNotFound market="sa" kind="product" data={data}/>,
 component:()=>{const {slug}=Route.useParams();const initial=Route.useLoaderData();return <StoreProductPage market="sa" slug={slug} initial={initial??null}/>;}
});
